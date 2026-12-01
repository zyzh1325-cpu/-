import crypto from "node:crypto";

/**
 * موصلات مصادر الوظائف الحقيقية. كل وظيفة تُرجع برابط مصدر أصلي وتقديم.
 * لا تُولَّد وظائف محلية إطلاقًا؛ إذا فشل المصدر لا تظهر بيانات بديلة.
 */

const USER_AGENT = "MasarJobsBot/1.0 (+https://masar.app; job search platform)";
const FETCH_TIMEOUT_MS = 20000;

async function getJson(url, { timeout = FETCH_TIMEOUT_MS } = {}) {
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} من ${new URL(url).host}`);
  return response.json();
}

function toIso(value) {
  if (value == null || value === "") return null;
  if (typeof value === "number") {
    const ms = value < 1e12 ? value * 1000 : value;
    const date = new Date(ms);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function safeUrl(value) {
  try {
    const url = new URL(String(value ?? ""));
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function stableId(prefix, ...parts) {
  const digest = crypto.createHash("sha1").update(parts.filter(Boolean).join("|")).digest("hex").slice(0, 16);
  return `${prefix}_${digest}`;
}

/* --------------------------------- Himalayas --------------------------------- */

export function normalizeHimalayasJob(job) {
  const title = String(job.title ?? "").trim();
  const company = String(job.companyName ?? "").trim();
  const sourceUrl = safeUrl(job.applicationLink || job.url || (job.companySlug ? `https://himalayas.app/companies/${job.companySlug}` : ""));
  if (!title || !company || !sourceUrl) return null;
  const applicationUrl = safeUrl(job.applicationLink || job.url) || sourceUrl;
  return {
    id: stableId("him", title.toLowerCase(), company.toLowerCase(), sourceUrl),
    sourceId: String(job.guid ?? job.id ?? sourceUrl),
    source: "himalayas",
    sourceLabel: "Himalayas",
    sourceLabelAr: "هيمالايا",
    sourceUrl,
    applicationUrl,
    title,
    company,
    companyLogo: safeUrl(job.companyLogo),
    employmentTypeRaw: job.employmentType || "",
    seniorityRaw: Array.isArray(job.seniority) ? job.seniority : job.seniority ? [job.seniority] : [],
    categories: [...(job.parentCategories || []), ...(job.categories || [])].filter(Boolean),
    locationRestrictions: Array.isArray(job.locationRestrictions) ? job.locationRestrictions : [],
    descriptionHtml: job.description || job.excerpt || "",
    salary: {
      min: Number.isFinite(job.minSalary) ? job.minSalary : null,
      max: Number.isFinite(job.maxSalary) ? job.maxSalary : null,
      currency: job.currency || "",
      period: job.salaryPeriod || "",
    },
    postedAt: toIso(job.pubDate ?? job.postedAt ?? job.publicationDate ?? job.createdAt),
    workMode: "remote",
    remote: true,
  };
}

export async function fetchHimalayas({ pages = 5, limit = 100 } = {}) {
  const collected = [];
  let offset = 0;
  for (let index = 0; index < pages; index += 1) {
    const payload = await getJson(`https://himalayas.app/jobs/api?limit=${limit}&offset=${offset}`);
    const batch = Array.isArray(payload.jobs) ? payload.jobs : [];
    collected.push(...batch);
    if (batch.length < limit) break;
    offset += limit;
  }
  return collected.map(normalizeHimalayasJob).filter(Boolean);
}

/* ---------------------------------- Jobicy ---------------------------------- */

export function normalizeJobicyJob(job) {
  const title = String(job.jobTitle ?? "").trim();
  const company = String(job.companyName ?? "").trim();
  const sourceUrl = safeUrl(job.url);
  if (!title || !company || !sourceUrl) return null;
  const geo = String(job.jobGeo ?? "").trim();
  const restrictions = geo && !/^anywhere$/i.test(geo) ? [geo] : [];
  const industries = Array.isArray(job.jobIndustry) ? job.jobIndustry : job.jobIndustry ? [job.jobIndustry] : [];
  return {
    id: stableId("jcy", title.toLowerCase(), company.toLowerCase(), sourceUrl),
    sourceId: String(job.id ?? sourceUrl),
    source: "jobicy",
    sourceLabel: "Jobicy",
    sourceLabelAr: "جوبيسي",
    sourceUrl,
    applicationUrl: sourceUrl,
    title,
    company,
    companyLogo: safeUrl(job.companyLogo),
    employmentTypeRaw: Array.isArray(job.jobType) ? job.jobType.join(", ") : job.jobType || "",
    seniorityRaw: job.jobLevel && !/^any$/i.test(job.jobLevel) ? [job.jobLevel] : [],
    categories: industries,
    locationRestrictions: restrictions,
    descriptionHtml: job.jobDescription || job.jobExcerpt || "",
    salary: {
      min: Number.isFinite(Number(job.annualSalaryMin)) && job.annualSalaryMin ? Number(job.annualSalaryMin) : null,
      max: Number.isFinite(Number(job.annualSalaryMax)) && job.annualSalaryMax ? Number(job.annualSalaryMax) : null,
      currency: job.salaryCurrency || "USD",
      period: job.annualSalaryMin || job.annualSalaryMax ? "annual" : "",
    },
    postedAt: toIso(job.pubDate),
    workMode: "remote",
    remote: true,
  };
}

export async function fetchJobicy({ count = 50 } = {}) {
  const payload = await getJson(`https://jobicy.com/api/v2/remote-jobs?count=${count}&geo=anywhere`);
  const jobs = Array.isArray(payload.jobs) ? payload.jobs : [];
  return jobs.map(normalizeJobicyJob).filter(Boolean);
}

/* ----------------------------------- Bayt ----------------------------------- */
/**
 * بيت (bayt.com) يعرض إعلانات سعودية حقيقية بصفحات عربية مُهيّأة للخادم،
 * تشمل المدينة والمنطقة والراتب ومستوى الخبرة وتاريخ النشر. نقرأ الصفحة كما هي
 * ونحيل دائمًا إلى رابط الإعلان الأصلي للتقديم؛ لا نضيف أي وظيفة غير موجودة.
 */

const BAYT_BASE = "https://www.bayt.com";
const BAYT_HEADERS = {
  Accept: "text/html,application/xhtml+xml",
  "Accept-Language": "ar,en;q=0.8",
  "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
};

async function getText(url, { timeout = FETCH_TIMEOUT_MS } = {}) {
  const response = await fetch(url, {
    headers: BAYT_HEADERS,
    redirect: "follow",
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} من ${new URL(url).host}`);
  return response.text();
}

function decodeEntities(value) {
  return String(value ?? "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function textOf(html) {
  return decodeEntities(String(html || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

const RELATIVE_UNITS = [
  [/دقيق/, 1],
  [/ساع/, 60],
  [/يوم|أيام/, 1440],
  [/أسبوع|أسابيع/, 10080],
  [/شهر|أشهر/, 43200],
  [/سنة|سنوات/, 525600],
];

function relativeToIso(text) {
  const value = String(text || "");
  const match = /قبل\s+(\d+)\s*(دقيقة|دقائق|ساعة|ساعات|يوم|أيام|أسبوع|أسابيع|شهر|أشهر|سنة|سنوات)/.exec(value);
  if (match) {
    const unit = RELATIVE_UNITS.find(([pattern]) => pattern.test(match[2]));
    const minutes = (unit ? unit[1] : 60) * Number(match[1]);
    return new Date(Date.now() - minutes * 60000).toISOString();
  }
  if (/أمس|منذ يوم/.test(value)) return new Date(Date.now() - 86400000).toISOString();
  if (/اليوم|قبل قليل|الآن/.test(value)) return new Date().toISOString();
  return null;
}

function parseSalary(text) {
  const match = /([\d,]+(?:\.\d+)?)\s*-\s*(?:SAR\s*)?([\d,]+(?:\.\d+)?)/i.exec(String(text || ""));
  if (!match) return { min: null, max: null, currency: "", period: "" };
  return {
    min: Number(match[1].replace(/,/g, "")),
    max: Number(match[2].replace(/,/g, "")),
    currency: /SAR|ر\.س|ريال/i.test(text) ? "SAR" : "",
    period: "monthly",
  };
}

function parseSeniority(text) {
  const value = String(text || "");
  if (/مبتدئ|بدون خبرة|حديث|0-1|1-2|أقل من سنة/i.test(value)) return ["entry"];
  if (/3-5|3 - 5|متوسط/i.test(value)) return ["mid"];
  if (/6\+|خبير|قيادي|مدير|senior/i.test(value)) return ["senior"];
  return [];
}

/** يحلّل صفحة إعلانات بيت العربية ويستخرج الوظائف الحقيقية فقط. */
export function parseBaytListing(html, { employmentHint = "" } = {}) {
  const cards = String(html || "").split(/(?=<li[^>]*data-js-job)/).slice(1);
  const jobs = [];
  for (const card of cards) {
    const jobId = /data-job-id="(\d+)"/.exec(card)?.[1];
    const href = /<h2[\s\S]{0,500}?<a[^>]*href="([^"]+)"/.exec(card)?.[1];
    if (!jobId || !href) continue;
    const titleAttr = /<h2[\s\S]{0,500}?<a[^>]*title="([^"]*)"/.exec(card)?.[1];
    const titleInner = /<h2[\s\S]{0,500}?<a[^>]*>([\s\S]{0,300}?)<\/a>/.exec(card)?.[1];
    const title = textOf(titleAttr || titleInner);
    if (!title) continue;
    const company = textOf(/<a[^>]*href="\/ar\/company\/[^"]*"[^>]*>([\s\S]{0,200}?)<\/a>/.exec(card)?.[1]);
    if (!company) continue;
    const sourceUrl = safeUrl(new URL(href, BAYT_BASE).href);
    if (!sourceUrl) continue;

    const locationBlock = /jb-label-location[^>]*>([\s\S]{0,900}?)<\/dt>/.exec(card)?.[1] || "";
    const places = [...locationBlock.matchAll(/<span[^>]*>([\s\S]*?)<\/span>/g)]
      .map(match => textOf(match[1]))
      .filter(Boolean);
    const areas = places.filter(place => !/السعودية|Saudi/i.test(place));
    const summary = textOf(/jb-descr[^>]*>([\s\S]{0,4000}?)<\/div>/.exec(card)?.[1]);
    const salaryText = textOf(/jb-label-salary[^>]*>([\s\S]{0,300}?)<\/dt>/.exec(card)?.[1]);
    const levelText = textOf(/jb-label-careerlevel[^>]*>([\s\S]{0,300}?)<\/dt>/.exec(card)?.[1]);
    const cardText = textOf(card);
    const dateText = /(قبل\s+\d+\s+[^\s،]+|أمس|اليوم)/.exec(cardText)?.[1] || "";

    const workMode = /عن بعد|عن بُعد|remote/i.test(cardText)
      ? "remote"
      : /هجين|hybrid/i.test(cardText)
        ? "hybrid"
        : "onsite";
    const employmentTypeRaw = employmentHint
      || (/دوام جزئي|part.?time/i.test(cardText) ? "Part-Time" : "");

    jobs.push({
      id: `bayt_${jobId}`,
      sourceId: jobId,
      source: "bayt",
      sourceLabel: "Bayt",
      sourceLabelAr: "بيت",
      sourceUrl,
      applicationUrl: sourceUrl,
      title,
      company,
      companyLogo: "",
      employmentTypeRaw,
      seniorityRaw: parseSeniority(levelText || cardText),
      categories: [],
      locationRestrictions: ["Saudi Arabia"],
      cityAr: areas[0] || "",
      regionText: areas.length > 1 ? areas[areas.length - 1] : "",
      descriptionHtml: summary,
      salary: parseSalary(salaryText),
      postedAt: relativeToIso(dateText),
      workMode,
      tamheer: employmentHint === "Internship" || /تمهير/.test(title),
      remote: workMode === "remote",
    });
  }
  return jobs;
}

export async function fetchBayt() {
  const targets = [
    { url: `${BAYT_BASE}/ar/saudi-arabia/jobs/`, employmentHint: "" },
    { url: `${BAYT_BASE}/ar/saudi-arabia/jobs/?q=${encodeURIComponent("تمهير")}`, employmentHint: "Internship" },
  ];
  const jobs = [];
  const errors = [];
  for (const target of targets) {
    try {
      const html = await getText(target.url);
      jobs.push(...parseBaytListing(html, { employmentHint: target.employmentHint }));
    } catch (error) {
      errors.push(String(error?.message || error));
    }
  }
  if (!jobs.length && errors.length) throw new Error(errors[0]);
  return jobs;
}

/* --------------------------------- التجميع --------------------------------- */

export async function fetchAllSources() {
  const results = await Promise.allSettled([
    fetchBayt().then(jobs => ({ name: "بيت", key: "bayt", jobs })),
    fetchHimalayas().then(jobs => ({ name: "Himalayas", key: "himalayas", jobs })),
    fetchJobicy().then(jobs => ({ name: "Jobicy", key: "jobicy", jobs })),
  ]);

  const jobs = [];
  const sources = [];
  for (const result of results) {
    if (result.status === "fulfilled") {
      jobs.push(...result.value.jobs);
      sources.push({ name: result.value.name, key: result.value.key, count: result.value.jobs.length, error: null });
    } else {
      sources.push({ name: "provider", key: "unknown", count: 0, error: String(result.reason?.message || result.reason) });
    }
  }
  return { jobs, sources };
}
