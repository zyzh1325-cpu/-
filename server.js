import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createStore } from "./lib/store.js";
import { createJobService } from "./lib/jobs.js";
import { fetchAllSources } from "./lib/providers.js";
import {
  createRateLimiter,
  createToken,
  hashPassword,
  newId,
  SESSION_TTL_MS,
  tokenHash,
  verifyPassword,
} from "./lib/auth.js";
import { EXPERIENCE_OPTIONS } from "./lib/arabic.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const COOKIE_NAME = "masar_session";
const MAX_BODY_BYTES = 32 * 1024;
const STATIC_FILES = new Map([
  ["/", "index.html"],
  ["/index.html", "index.html"],
  ["/styles.css", "styles.css"],
  ["/script.js", "script.js"],
]);
const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Content-Security-Policy":
    "default-src 'self'; img-src 'self' https: data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
};

function sendJson(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Length": Buffer.byteLength(body),
    ...SECURITY_HEADERS,
    ...extraHeaders,
  });
  res.end(body);
}

function sendError(res, status, message, extraHeaders = {}) {
  sendJson(res, status, { error: message }, extraHeaders);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", chunk => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error("حجم الطلب كبير جدًا"), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(Object.assign(new Error("صيغة الطلب غير صحيحة"), { status: 400 }));
      }
    });
    req.on("error", reject);
  });
}

function parseCookies(header = "") {
  const out = {};
  for (const part of String(header).split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    const key = part.slice(0, index).trim();
    if (!key) continue;
    out[key] = decodeURIComponent(part.slice(index + 1).trim());
  }
  return out;
}

function cookieHeader(token, { secure, maxAgeSeconds }) {
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

function clientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) return forwarded.split(",")[0].trim();
  return req.socket.remoteAddress || "unknown";
}

function isSecure(req) {
  return String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim() === "https";
}

function validEmail(value) {
  const email = String(value ?? "").trim().toLowerCase();
  if (email.length < 5 || email.length > 120) return null;
  return /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email) ? email : null;
}

function cleanText(value, max) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

function publicUser(user, savedJobs) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    city: user.city || "",
    field: user.field || "",
    experience: user.experience || "",
    education: user.education || "",
    skills: Array.isArray(user.skills) ? user.skills : [],
    bio: user.bio || "",
    createdAt: user.createdAt,
    savedJobs,
  };
}

export function createApp({ dataDir = path.join(__dirname, "data"), provider = fetchAllSources, log = console } = {}) {
  const store = createStore(dataDir);
  const jobs = createJobService({ store, provider, log });
  const loginLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, max: 25 });
  const signupLimiter = createRateLimiter({ windowMs: 60 * 60 * 1000, max: 15 });

  const db = store.getDb();
  // تنظيف الجلسات المنتهية عند الإقلاع.
  for (const [key, session] of Object.entries(db.sessions)) {
    if (!session || !session.expiresAt || new Date(session.expiresAt).getTime() <= Date.now()) {
      delete db.sessions[key];
    }
  }
  store.saveDb();

  function currentUser(req) {
    const token = parseCookies(req.headers.cookie)[COOKIE_NAME];
    if (!token) return null;
    const hash = tokenHash(token);
    const session = db.sessions[hash];
    if (!session) return null;
    if (!session.expiresAt || new Date(session.expiresAt).getTime() <= Date.now()) {
      delete db.sessions[hash];
      store.saveDb();
      return null;
    }
    const user = db.users.find(item => item.id === session.userId);
    if (!user) {
      delete db.sessions[hash];
      store.saveDb();
      return null;
    }
    return user;
  }

  function savedIds(userId) {
    const list = db.saved[userId];
    return Array.isArray(list) ? list : [];
  }

  function savedJobs(userId) {
    const ids = savedIds(userId);
    return ids.map(id => jobs.getJob(id)).filter(Boolean);
  }

  function createSession(req, res, user) {
    const token = createToken();
    db.sessions[tokenHash(token)] = {
      userId: user.id,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
    };
    store.saveDb();
    res.setHeader("Set-Cookie", cookieHeader(token, { secure: isSecure(req), maxAgeSeconds: SESSION_TTL_MS / 1000 }));
  }

  function clearSession(req, res) {
    const token = parseCookies(req.headers.cookie)[COOKIE_NAME];
    if (token) {
      delete db.sessions[tokenHash(token)];
      store.saveDb();
    }
    res.setHeader("Set-Cookie", cookieHeader("", { secure: isSecure(req), maxAgeSeconds: 0 }));
  }

  function sameOrigin(req) {
    const origin = req.headers.origin;
    if (!origin) return true;
    try {
      const host = req.headers.host;
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }

  async function handleApi(req, res, url) {
    const method = req.method || "GET";
    const pathname = url.pathname;

    if (method === "GET" && pathname === "/api/health") {
      const stats = jobs.stats();
      return sendJson(res, 200, {
        ok: stats.jobs > 0,
        jobs: stats.jobs,
        updatedAt: stats.updatedAt,
        sources: stats.sources,
        error: stats.error,
      });
    }

    if (method === "GET" && pathname === "/api/meta") {
      return sendJson(res, 200, {
        experienceOptions: EXPERIENCE_OPTIONS,
        cities: jobs.search({ pageSize: 1 }).facets.cities,
      });
    }

    if (method === "GET" && pathname === "/api/jobs") {
      if (jobs.stats().jobs === 0) await jobs.refresh();
      const result = jobs.search(Object.fromEntries(url.searchParams.entries()));
      return sendJson(res, 200, result);
    }

    if (method === "GET" && pathname.startsWith("/api/jobs/")) {
      if (jobs.stats().jobs === 0) await jobs.refresh();
      const id = decodeURIComponent(pathname.slice("/api/jobs/".length));
      const job = jobs.getJob(id);
      if (!job) return sendError(res, 404, "لم يتم العثور على هذه الوظيفة، ربما انتهت صلاحية الإعلان.");
      const user = currentUser(req);
      const saved = user ? savedIds(user.id).includes(job.id) : false;
      return sendJson(res, 200, { job: { ...job, saved } });
    }

    if (method === "GET" && pathname === "/api/companies") {
      if (jobs.stats().jobs === 0) await jobs.refresh();
      return sendJson(res, 200, { companies: jobs.companies(16) });
    }

    if (method === "GET" && pathname === "/api/auth/me") {
      const user = currentUser(req);
      if (!user) return sendJson(res, 200, { user: null, savedJobs: [] });
      return sendJson(res, 200, { user: publicUser(user, savedJobs(user.id)), savedJobs: savedJobs(user.id) });
    }

    if (method === "POST" && pathname === "/api/auth/signup") {
      if (!sameOrigin(req)) return sendError(res, 403, "طلب غير مسموح.");
      const ip = clientIp(req);
      if (!signupLimiter.check(ip)) return sendError(res, 429, "تم إنشاء حسابات كثيرة من هذا الجهاز. حاول لاحقًا.");
      const body = await readBody(req);
      const name = cleanText(body.name, 60);
      const email = validEmail(body.email);
      const password = String(body.password ?? "");
      if (name.length < 2) return sendError(res, 400, "يرجى إدخال الاسم بشكل صحيح.");
      if (!email) return sendError(res, 400, "يرجى إدخال بريد إلكتروني صحيح.");
      if (password.length < 8) return sendError(res, 400, "كلمة المرور يجب أن تكون ٨ أحرف على الأقل.");
      if (password.length > 128) return sendError(res, 400, "كلمة المرور طويلة جدًا.");
      if (db.users.some(user => user.email === email)) {
        return sendError(res, 409, "هذا البريد الإلكتروني مسجل مسبقًا. يمكنك تسجيل الدخول.");
      }
      const { salt, hash } = hashPassword(password);
      const user = {
        id: newId("usr"),
        name,
        email,
        salt,
        hash,
        city: cleanText(body.city, 60),
        field: cleanText(body.field, 60),
        experience: EXPERIENCE_OPTIONS.some(option => option.value === body.experience) ? body.experience : "entry",
        education: "",
        skills: [],
        bio: "",
        createdAt: new Date().toISOString(),
      };
      db.users.push(user);
      db.saved[user.id] = [];
      store.saveDb();
      createSession(req, res, user);
      return sendJson(res, 201, { user: publicUser(user, []) });
    }

    if (method === "POST" && pathname === "/api/auth/login") {
      if (!sameOrigin(req)) return sendError(res, 403, "طلب غير مسموح.");
      const ip = clientIp(req);
      if (!loginLimiter.check(ip)) return sendError(res, 429, "محاولات دخول كثيرة. حاول بعد قليل.");
      const body = await readBody(req);
      const email = validEmail(body.email);
      const password = String(body.password ?? "");
      if (!email || !password) return sendError(res, 400, "يرجى إدخال البريد الإلكتروني وكلمة المرور.");
      const user = db.users.find(item => item.email === email);
      if (!user || !verifyPassword(password, user.salt, user.hash)) {
        return sendError(res, 401, "البريد الإلكتروني أو كلمة المرور غير صحيحة.");
      }
      createSession(req, res, user);
      return sendJson(res, 200, { user: publicUser(user, savedJobs(user.id)) });
    }

    if (method === "POST" && pathname === "/api/auth/logout") {
      if (!sameOrigin(req)) return sendError(res, 403, "طلب غير مسموح.");
      clearSession(req, res);
      return sendJson(res, 200, { ok: true });
    }

    if (method === "PATCH" && pathname === "/api/me") {
      if (!sameOrigin(req)) return sendError(res, 403, "طلب غير مسموح.");
      const user = currentUser(req);
      if (!user) return sendError(res, 401, "يجب تسجيل الدخول أولًا.");
      const body = await readBody(req);
      if (body.name !== undefined) {
        const name = cleanText(body.name, 60);
        if (name.length < 2) return sendError(res, 400, "يرجى إدخال الاسم بشكل صحيح.");
        user.name = name;
      }
      if (body.city !== undefined) user.city = cleanText(body.city, 60);
      if (body.field !== undefined) user.field = cleanText(body.field, 60);
      if (body.education !== undefined) user.education = cleanText(body.education, 80);
      if (body.bio !== undefined) user.bio = String(body.bio ?? "").slice(0, 600);
      if (body.experience !== undefined) {
        user.experience = EXPERIENCE_OPTIONS.some(option => option.value === body.experience) ? body.experience : user.experience;
      }
      if (body.skills !== undefined) {
        const list = Array.isArray(body.skills) ? body.skills : String(body.skills ?? "").split(/[,،;]/);
        user.skills = [...new Set(list.map(item => cleanText(item, 30)).filter(Boolean))].slice(0, 15);
      }
      store.saveDb();
      return sendJson(res, 200, { user: publicUser(user, savedJobs(user.id)) });
    }

    if (method === "POST" && pathname === "/api/me/saved") {
      if (!sameOrigin(req)) return sendError(res, 403, "طلب غير مسموح.");
      const user = currentUser(req);
      if (!user) return sendError(res, 401, "يجب تسجيل الدخول لحفظ الوظائف.");
      const body = await readBody(req);
      const jobId = String(body.jobId ?? "");
      if (jobs.stats().jobs === 0) await jobs.refresh();
      if (!jobs.getJob(jobId)) return sendError(res, 404, "لم يتم العثور على هذه الوظيفة.");
      const list = new Set(savedIds(user.id));
      list.add(jobId);
      db.saved[user.id] = [...list];
      store.saveDb();
      return sendJson(res, 200, { savedJobs: savedJobs(user.id), saved: true });
    }

    if (method === "DELETE" && pathname.startsWith("/api/me/saved/")) {
      if (!sameOrigin(req)) return sendError(res, 403, "طلب غير مسموح.");
      const user = currentUser(req);
      if (!user) return sendError(res, 401, "يجب تسجيل الدخول لحفظ الوظائف.");
      const jobId = decodeURIComponent(pathname.slice("/api/me/saved/".length));
      db.saved[user.id] = savedIds(user.id).filter(id => id !== jobId);
      store.saveDb();
      return sendJson(res, 200, { savedJobs: savedJobs(user.id), saved: false });
    }

    if (method === "POST" && pathname === "/api/me/saved/sync") {
      if (!sameOrigin(req)) return sendError(res, 403, "طلب غير مسموح.");
      const user = currentUser(req);
      if (!user) return sendError(res, 401, "يجب تسجيل الدخول لحفظ الوظائف.");
      const body = await readBody(req);
      const incoming = Array.isArray(body.jobIds) ? body.jobIds : [];
      if (jobs.stats().jobs === 0) await jobs.refresh();
      const merged = new Set(savedIds(user.id));
      for (const id of incoming) {
        if (jobs.getJob(String(id))) merged.add(String(id));
      }
      db.saved[user.id] = [...merged];
      store.saveDb();
      return sendJson(res, 200, { savedJobs: savedJobs(user.id) });
    }

    return sendError(res, 404, "مسار غير موجود.");
  }

  function serveStatic(req, res, pathname) {
    const file = STATIC_FILES.get(pathname);
    if (!file) return false;
    const fullPath = path.join(__dirname, file);
    let content;
    try {
      content = fs.readFileSync(fullPath);
    } catch {
      return false;
    }
    const isHtml = file.endsWith(".html");
    res.writeHead(200, {
      "Content-Type": CONTENT_TYPES[path.extname(file)] || "application/octet-stream",
      "Content-Length": content.length,
      "Cache-Control": isHtml ? "no-cache" : "public, max-age=300",
      ...SECURITY_HEADERS,
    });
    res.end(req.method === "HEAD" ? undefined : content);
    return true;
  }

  const server = http.createServer(async (req, res) => {
    let url;
    try {
      url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    } catch {
      return sendError(res, 400, "طلب غير صالح.");
    }

    try {
      if (url.pathname.startsWith("/api/")) {
        await handleApi(req, res, url);
        return;
      }
      if ((req.method === "GET" || req.method === "HEAD") && serveStatic(req, res, url.pathname)) return;
      if (req.method === "GET" || req.method === "HEAD") {
        res.writeHead(404, { "Content-Type": "text/html; charset=utf-8", ...SECURITY_HEADERS });
        res.end("<!doctype html><html lang=\"ar\" dir=\"rtl\"><meta charset=\"utf-8\"><title>غير موجود</title><p>الصفحة غير موجودة. <a href=\"/\">العودة إلى مسار</a></p></html>");
        return;
      }
      sendError(res, 405, "طريقة الطلب غير مدعومة.");
    } catch (error) {
      const status = error?.status || 500;
      if (status >= 500) log.error?.("[masar] خطأ في الخادم:", error);
      sendError(res, status, status === 500 ? "حدث خطأ غير متوقع. حاول مرة أخرى." : String(error.message));
    }
  });

  return { server, jobs, store };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.PORT) || 3000;
  const host = "0.0.0.0";
  const { server, jobs } = createApp();
  server.listen(port, host, () => {
    console.log(`[masar] يعمل على http://${host}:${port}`);
  });
  jobs.refresh().catch(error => console.error("[masar] تعذر التحديث الأولي:", error.message));
  setInterval(() => {
    jobs.refresh({ force: true }).catch(error => console.error("[masar] تعذر التحديث الدوري:", error.message));
  }, 6 * 60 * 60 * 1000).unref();
}
