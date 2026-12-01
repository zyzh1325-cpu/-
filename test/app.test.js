import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { createApp } from "../server.js";

const posted = new Date().toISOString();

// بيانات اختبار اصطناعية للمزود فقط (لا تظهر للمستخدم): تتحقق من منطق التعريب والفلترة.
const rawJobs = [
  {
    id: "him_1",
    title: "محاسب",
    company: "شركة النور",
    locationRestrictions: ["Saudi Arabia"],
    employmentTypeRaw: "Full-Time",
    seniorityRaw: ["entry"],
    categories: ["Accounting"],
    descriptionHtml: "<p>مطلوب محاسب حديث التخرج للعمل في الرياض.</p>",
    applicationUrl: "https://example.com/apply/1",
    sourceUrl: "https://example.com/jobs/1",
    sourceLabel: "Himalayas",
    sourceLabelAr: "هيمالايا",
    source: "himalayas",
    postedAt: posted,
  },
  {
    id: "him_2",
    title: "Frontend Developer",
    company: "Acme",
    locationRestrictions: ["Worldwide"],
    employmentTypeRaw: "Full-Time",
    seniorityRaw: ["senior"],
    categories: ["Engineering"],
    descriptionHtml: "<p>Build web applications.</p>",
    applicationUrl: "https://example.com/apply/2",
    sourceUrl: "https://example.com/jobs/2",
    sourceLabel: "Himalayas",
    sourceLabelAr: "هيمالايا",
    source: "himalayas",
    postedAt: posted,
  },
  {
    id: "jcy_3",
    title: "Marketing Intern",
    company: "Beta",
    locationRestrictions: ["Anywhere"],
    employmentTypeRaw: "Internship",
    seniorityRaw: [],
    categories: ["Marketing"],
    descriptionHtml: "<p>Internship program.</p>",
    applicationUrl: "https://example.com/apply/3",
    sourceUrl: "https://example.com/jobs/3",
    sourceLabel: "Jobicy",
    sourceLabelAr: "جوبيسي",
    source: "jobicy",
    postedAt: posted,
  },
  {
    id: "him_4",
    title: "Nurse",
    company: "US Clinic",
    locationRestrictions: ["United States"],
    employmentTypeRaw: "Full-Time",
    seniorityRaw: ["mid"],
    categories: ["Health"],
    descriptionHtml: "<p>United States only.</p>",
    applicationUrl: "https://example.com/apply/4",
    sourceUrl: "https://example.com/jobs/4",
    sourceLabel: "Himalayas",
    sourceLabelAr: "هيمالايا",
    source: "himalayas",
    postedAt: posted,
  },
];

const okProvider = async () => ({
  jobs: rawJobs,
  sources: [{ name: "مصدر اختبار", key: "test", count: rawJobs.length, error: null }],
});

const silentLog = { info() {}, error() {} };

async function startApp(provider = okProvider) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "masar-test-"));
  const { server } = createApp({ dataDir, provider, log: silentLog });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    base,
    dataDir,
    close: () => new Promise(resolve => server.close(resolve)),
  };
}

async function getJson(base, pathName, headers = {}) {
  const response = await fetch(`${base}${pathName}`, { headers });
  return { status: response.status, body: await response.json(), response };
}

async function postJson(base, pathName, body, headers = {}) {
  const response = await fetch(`${base}${pathName}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: await response.json(), response };
}

function cookieOf(response) {
  const raw = response.headers.get("set-cookie") || "";
  return raw.split(";")[0];
}

test("يعرض وظائف حقيقية مع عنوان ووصف عربي ورابط تقديم أصلي", async () => {
  const app = await startApp();
  try {
    const { status, body } = await getJson(app.base, "/api/jobs?pageSize=50");
    assert.equal(status, 200);
    assert.equal(body.total, 3, "الوظائف غير المتاحة للسعودية/العالم تُستبعد");
    for (const job of body.data) {
      assert.ok(job.titleAr && job.titleAr.length > 0, "لكل وظيفة عنوان عربي");
      assert.match(job.descriptionAr, /[\u0600-\u06FF]/, "الوصف العربي موجود");
      assert.match(job.applicationUrl, /^https:\/\//, "رابط التقديم الأصلي متاح");
      assert.ok(job.sourceLabel, "مصدر الوظيفة مذكور");
    }
    const arabicJob = body.data.find(job => job.id === "him_1");
    assert.equal(arabicJob.titleAr, "محاسب");
    assert.equal(arabicJob.applicationUrl, "https://example.com/apply/1");
    assert.equal(arabicJob.availability, "saudi");
  } finally {
    await app.close();
  }
});

test("البحث يعمل بالكلمات العربية والإنجليزية", async () => {
  const app = await startApp();
  try {
    const arabic = await getJson(app.base, `/api/jobs?q=${encodeURIComponent("محاسب")}`);
    assert.equal(arabic.body.total, 1);
    assert.equal(arabic.body.data[0].id, "him_1");

    const arabicCity = await getJson(app.base, `/api/jobs?q=${encodeURIComponent("الرياض")}`);
    assert.equal(arabicCity.body.total, 1, "البحث داخل الوصف العربي يعمل");

    const english = await getJson(app.base, "/api/jobs?q=developer");
    assert.equal(english.body.total, 1);
    assert.equal(english.body.data[0].id, "him_2");

    const none = await getJson(app.base, `/api/jobs?q=${encodeURIComponent("طب بيطري")}`);
    assert.equal(none.body.total, 0, "البحث لا يخترع نتائج");
  } finally {
    await app.close();
  }
});

test("فلاتر المدينة والمجال ونوع الدوام والخبرة تعمل", async () => {
  const app = await startApp();
  try {
    const all = await getJson(app.base, "/api/jobs?pageSize=50");
    const facets = all.body.facets;
    assert.ok(facets.cities.length > 0);
    assert.ok(facets.fields.length > 0);
    assert.ok(facets.types.length > 0);

    const city = facets.cities[0].value;
    const byCity = await getJson(app.base, `/api/jobs?city=${encodeURIComponent(city)}&pageSize=50`);
    assert.ok(byCity.body.total > 0);
    assert.ok(byCity.body.data.every(job => job.cityAr === city));

    const field = facets.fields[0].value;
    const byField = await getJson(app.base, `/api/jobs?field=${encodeURIComponent(field)}&pageSize=50`);
    assert.ok(byField.body.total > 0);
    assert.ok(byField.body.data.every(job => job.fieldAr === field));

    const type = facets.types[0].value;
    const byType = await getJson(app.base, `/api/jobs?type=${encodeURIComponent(type)}&pageSize=50`);
    assert.ok(byType.body.total > 0);
    assert.ok(byType.body.data.every(job => job.typeAr === type));

    const entry = await getJson(app.base, "/api/jobs?experience=entry");
    assert.equal(entry.body.total, 1);
    assert.equal(entry.body.data[0].id, "him_1");

    const internship = await getJson(app.base, "/api/jobs?experience=internship");
    assert.equal(internship.body.total, 1);
    assert.equal(internship.body.data[0].id, "jcy_3");
  } finally {
    await app.close();
  }
});

test("تفاصيل الوظيفة تُفتح بمعرّفها وتحتوي بيانات التقديم", async () => {
  const app = await startApp();
  try {
    const { status, body } = await getJson(app.base, "/api/jobs/jcy_3");
    assert.equal(status, 200);
    assert.equal(body.job.company, "Beta");
    assert.equal(body.job.sourceLabel, "Jobicy");
    assert.equal(body.job.applicationUrl, "https://example.com/apply/3");
    assert.ok(body.job.descriptionAr.includes("Beta"));

    const missing = await getJson(app.base, "/api/jobs/does-not-exist");
    assert.equal(missing.status, 404);
  } finally {
    await app.close();
  }
});

test("إنشاء حساب ثم دخول ثم حفظ وإلغاء حفظ الوظيفة", async () => {
  const app = await startApp();
  try {
    const signup = await postJson(app.base, "/api/auth/signup", {
      name: "نورة",
      email: "noura@example.com",
      password: "strongpass123",
      city: "الرياض",
    });
    assert.equal(signup.status, 201);
    assert.equal(signup.body.user.email, "noura@example.com");
    const cookie = cookieOf(signup.response);
    assert.ok(cookie.startsWith("masar_session="));

    const me = await getJson(app.base, "/api/auth/me", { Cookie: cookie });
    assert.equal(me.body.user.name, "نورة");
    assert.deepEqual(me.body.savedJobs, []);

    const save = await postJson(app.base, "/api/me/saved", { jobId: "him_1" }, { Cookie: cookie });
    assert.equal(save.status, 200);
    assert.equal(save.body.savedJobs.length, 1);
    assert.equal(save.body.savedJobs[0].id, "him_1");

    const detail = await getJson(app.base, "/api/jobs/him_1", { Cookie: cookie });
    assert.equal(detail.body.job.saved, true);

    const remove = await fetch(`${app.base}/api/me/saved/him_1`, { method: "DELETE", headers: { Cookie: cookie } });
    assert.equal(remove.status, 200);
    assert.equal((await remove.json()).savedJobs.length, 0);

    const login = await postJson(app.base, "/api/auth/login", {
      email: "noura@example.com",
      password: "strongpass123",
    });
    assert.equal(login.status, 200);
    assert.equal(login.body.user.name, "نورة");

    const wrong = await postJson(app.base, "/api/auth/login", {
      email: "noura@example.com",
      password: "wrong-password",
    });
    assert.equal(wrong.status, 401);

    const duplicate = await postJson(app.base, "/api/auth/signup", {
      name: "نورة",
      email: "noura@example.com",
      password: "strongpass123",
    });
    assert.equal(duplicate.status, 409);
  } finally {
    await app.close();
  }
});

test("المفضلة والملف الشخصي يتطلبان تسجيل الدخول", async () => {
  const app = await startApp();
  try {
    const anonymous = await postJson(app.base, "/api/me/saved", { jobId: "him_1" });
    assert.equal(anonymous.status, 401);

    const profile = await fetch(`${app.base}/api/me`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "زائر" }),
    });
    assert.equal(profile.status, 401);

    const signup = await postJson(app.base, "/api/auth/signup", {
      name: "سعد",
      email: "saad@example.com",
      password: "strongpass123",
    });
    const cookie = cookieOf(signup.response);
    const updated = await fetch(`${app.base}/api/me`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({
        name: "سعد العتيبي",
        city: "جدة",
        field: "تقنية المعلومات",
        experience: "internship",
        education: "بكالوريوس",
        skills: "Excel، تحليل بيانات",
        bio: "حديث تخرج",
      }),
    });
    assert.equal(updated.status, 200);
    const body = await updated.json();
    assert.equal(body.user.city, "جدة");
    assert.equal(body.user.experience, "internship");
    assert.deepEqual(body.user.skills, ["Excel", "تحليل بيانات"]);

    const logout = await postJson(app.base, "/api/auth/logout", {}, { Cookie: cookie });
    assert.equal(logout.status, 200);
    const after = await getJson(app.base, "/api/auth/me", { Cookie: cookie });
    assert.equal(after.body.user, null);
  } finally {
    await app.close();
  }
});

test("الواجهة تُخدم بالعربية واتجاه RTL مع الملفات المرتبطة", async () => {
  const app = await startApp();
  try {
    const page = await fetch(`${app.base}/`);
    const html = await page.text();
    assert.equal(page.status, 200);
    assert.match(html, /lang="ar"/);
    assert.match(html, /dir="rtl"/);
    assert.match(html, /id="jobList"/);

    for (const file of ["/styles.css", "/script.js"]) {
      const response = await fetch(`${app.base}${file}`);
      assert.equal(response.status, 200, `${file} متاح`);
    }
  } finally {
    await app.close();
  }
});

test("فشل المصدر لا ينتج وظائف وهمية", async () => {
  const app = await startApp(async () => {
    throw new Error("تعذر الاتصال بالمصدر");
  });
  try {
    const { status, body } = await getJson(app.base, "/api/jobs");
    assert.equal(status, 200);
    assert.deepEqual(body.data, []);
    assert.equal(body.total, 0);
    assert.ok(body.error, "الخطأ معلن للمستخدم");
  } finally {
    await app.close();
  }
});
