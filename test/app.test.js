import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { createApp } from "../server.js";
import { parseBaytListing } from "../lib/providers.js";

const posted = new Date().toISOString();

// بيانات اختبار اصطناعية للمزود فقط (لا تظهر للمستخدم): تتحقق من منطق التعريب والفلترة.
const rawJobs = [
  {
    id: "him_1",
    title: "محاسب",
    company: "شركة النور",
    workMode: "remote",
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
    workMode: "remote",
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
    workMode: "remote",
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
  await new Promise(resolve => server.listen(0, resolve));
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
    assert.match(html, /id="cityFilter"/, "فلتر المدينة متاح");
    assert.doesNotMatch(html, /id="regionFilter"/, "فلتر المنطقة أُزيل");
    assert.doesNotMatch(html, /id="region"/, "حقل المنطقة أُزيل من البحث");
    assert.doesNotMatch(html, /id="dataStatus"/, "سطر عدد الوظائف أُزيل من الواجهة");
    assert.doesNotMatch(html, /id="resultsCount"/, "عدّاد الوظائف أُزيل من الواجهة");
    assert.doesNotMatch(html, /وظيفة متاحة الآن/, "لا يظهر نص عدد الوظائف المتاحة");

    for (const file of ["/styles.css", "/script.js"]) {
      const response = await fetch(`${app.base}${file}`);
      assert.equal(response.status, 200, `${file} متاح`);
    }

    const script = await (await fetch(`${app.base}/script.js`)).text();
    assert.doesNotMatch(script, /آخر تحديث للمصادر/, "لا تُعرض جملة آخر تحديث للمصادر");
    assert.doesNotMatch(script, /وظيفة متاحة الآن/, "لا تُعرض جملة عدد الوظائف المتاحة");
    assert.doesNotMatch(script, /resultsCount|dataStatus/, "لا يوجد أي عدّاد وظائف في الواجهة");
    assert.match(script, /card-apply/, "رابط التقديم المباشر في البطاقة");
    assert.match(script, /postedSinceLabel/, "الوقت المنقضي منذ النشر");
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

/* ------------------- وظائف سعودية حضورية/عن بعد/جزئية/تمهير ------------------- */

const baytJobs = [
  {
    id: "bayt_901",
    title: "محاسب",
    company: "شركة أكمي",
    locationRestrictions: ["Saudi Arabia"],
    employmentTypeRaw: "Part-Time",
    seniorityRaw: ["entry"],
    categories: [],
    cityAr: "جدة",
    regionText: "مكة المكرمة",
    descriptionHtml: "دوام جزئي في جدة لمن لديه خبرة محدودة.",
    applicationUrl: "https://www.bayt.com/ar/saudi-arabia/jobs/accountant-901/",
    sourceUrl: "https://www.bayt.com/ar/saudi-arabia/jobs/accountant-901/",
    sourceLabel: "Bayt",
    sourceLabelAr: "بيت",
    source: "bayt",
    postedAt: posted,
    workMode: "onsite",
  },
  {
    id: "bayt_902",
    title: "مهندس مدني",
    company: "شركة البناء",
    locationRestrictions: ["Saudi Arabia"],
    employmentTypeRaw: "",
    seniorityRaw: ["entry"],
    categories: [],
    cityAr: "الدمام",
    regionText: "الشرقية",
    descriptionHtml: "مطلوب مهندس مدني حديث التخرج.",
    applicationUrl: "https://www.bayt.com/ar/saudi-arabia/jobs/civil-engineer-902/",
    sourceUrl: "https://www.bayt.com/ar/saudi-arabia/jobs/civil-engineer-902/",
    sourceLabel: "Bayt",
    sourceLabelAr: "بيت",
    source: "bayt",
    postedAt: posted,
    workMode: "onsite",
  },
  {
    id: "bayt_903",
    title: "مساعد إداري - تمهير",
    company: "شركة تطوير",
    locationRestrictions: ["Saudi Arabia"],
    employmentTypeRaw: "Internship",
    seniorityRaw: ["entry"],
    categories: [],
    cityAr: "الرياض",
    regionText: "الرياض",
    descriptionHtml: "برنامج تمهير للتدريب على رأس العمل.",
    applicationUrl: "https://www.bayt.com/ar/saudi-arabia/jobs/tamheer-903/",
    sourceUrl: "https://www.bayt.com/ar/saudi-arabia/jobs/tamheer-903/",
    sourceLabel: "Bayt",
    sourceLabelAr: "بيت",
    source: "bayt",
    postedAt: posted,
    workMode: "onsite",
    tamheer: true,
  },
  {
    id: "bayt_904",
    title: "مطور واجهات",
    company: "شركة رقمية",
    locationRestrictions: ["Saudi Arabia"],
    employmentTypeRaw: "",
    seniorityRaw: ["entry"],
    categories: [],
    cityAr: "الرياض",
    regionText: "الرياض",
    descriptionHtml: "عمل عن بعد من داخل المملكة.",
    applicationUrl: "https://www.bayt.com/ar/saudi-arabia/jobs/frontend-904/",
    sourceUrl: "https://www.bayt.com/ar/saudi-arabia/jobs/frontend-904/",
    sourceLabel: "Bayt",
    sourceLabelAr: "بيت",
    source: "bayt",
    postedAt: posted,
    workMode: "remote",
  },
];

const saudiProvider = async () => ({
  jobs: [...rawJobs, ...baytJobs],
  sources: [{ name: "مصدر اختبار", key: "test", count: rawJobs.length + baytJobs.length, error: null }],
});

test("محلّل إعلانات بيت يستخرج وظيفة حقيقية برابط تقديم أصلي", () => {
  const html = `
  <ul class="row is-m p0 m0">
    <li data-js-job data-job-id="5512744" class="col is-12 p0">
      <h2 class="jb-title"><a href="/ar/saudi-arabia/jobs/project-engineer-5512744/" title="مهندس مشروع">مهندس مشروع</a></h2>
      <div class="job-company-location-wrapper"><div><a href="/ar/company/elite-orient-1/" class="t-default">Elite Orient</a></div></div>
      <div class="jb-descr"><span class="t-ai t-bold">ملخص: </span>ارفع مسيرتك كمهندس ميكانيكي في الرياض، السعودية.</div>
      <dl class="m0">
        <dt class="p0 m20r jb-label-location job-company-location-wrapper"><a href="/ar/saudi-arabia/jobs/jobs-in-al-muhammadiyah-riyadh/"><span>المحمدية</span></a>، <a href="/x"><span>الرياض</span></a>، <a href="/y"><span>السعودية</span></a></dt>
        <dt class="p0 m20r jb-label-salary">SAR 7,500 - SAR 11,250</dt>
        <dt class="p0 m20r jb-label-careerlevel">مبتدئ الخبرة</dt>
      </dl>
      <span class="t-mute">قبل 3 ساعات</span>
    </li>
    <li data-js-job data-job-id="5512745" class="col is-12 p0">
      <h2 class="jb-title"><a href="/ar/saudi-arabia/jobs/part-time-clerk-5512745/" title="كاتب">كاتب</a></h2>
      <div class="job-company-location-wrapper"><div><a href="/ar/company/rawaa-2/" class="t-default">شركة رواء</a></div></div>
      <div class="jb-descr">مطلوب كاتب بدوام جزئي في جدة.</div>
      <dl class="m0">
        <dt class="p0 m20r jb-label-location"><a href="/x"><span>جدة</span></a>، <a href="/y"><span>السعودية</span></a></dt>
      </dl>
      <span class="t-mute">قبل 5 أيام</span>
    </li>
  </ul>`;

  const parsed = parseBaytListing(html);
  assert.equal(parsed.length, 2, "يستخرج وظيفتين فقط من الصفحة");
  const first = parsed[0];
  assert.equal(first.id, "bayt_5512744");
  assert.equal(first.title, "مهندس مشروع");
  assert.equal(first.company, "Elite Orient");
  assert.equal(first.cityAr, "المحمدية");
  assert.equal(first.regionText, "الرياض");
  assert.equal(first.salary.min, 7500);
  assert.equal(first.salary.max, 11250);
  assert.equal(first.workMode, "onsite");
  assert.match(first.applicationUrl, /^https:\/\/www\.bayt\.com\/ar\/saudi-arabia\/jobs\//);
  assert.ok(!Number.isNaN(new Date(first.postedAt).getTime()), "تاريخ النشر حقيقي");
  assert.equal(parsed[1].employmentTypeRaw, "Part-Time", "يستنتج الدوام الجزئي من نص الإعلان");
});

test("فلترة المناطق والمدن ونوع الدوام وتمهير على وظائف سعودية", async () => {
  const app = await startApp(saudiProvider);
  try {
    const all = await getJson(app.base, "/api/jobs?pageSize=50");
    assert.equal(all.status, 200);
    assert.equal(all.body.total, 7, "وظائف السعودية الحقيقية فقط");

    const regions = all.body.facets.regions;
    assert.ok(regions.length >= 13, "قائمة المناطق تشمل مناطق المملكة");
    const makkah = regions.find(region => region.value === "makkah");
    assert.ok(makkah, "منطقة مكة المكرمة متاحة");
    assert.ok(makkah.count >= 1);
    assert.equal(all.body.facets.modes.length, 4, "حضوري/عن بعد/هجين/جزئي");

    const onsite = await getJson(app.base, "/api/jobs?mode=onsite&pageSize=50");
    assert.equal(onsite.body.total, 3);
    assert.ok(onsite.body.data.every(job => job.workMode === "onsite"));

    const partTime = await getJson(app.base, "/api/jobs?mode=parttime&pageSize=50");
    assert.equal(partTime.body.total, 1);
    assert.equal(partTime.body.data[0].id, "bayt_901");
    assert.equal(partTime.body.data[0].employmentType, "parttime");

    const remote = await getJson(app.base, "/api/jobs?mode=remote&pageSize=50");
    assert.equal(remote.body.total, 4, "وظائف عن بعد من المصادر البعيدة + وظيفة بيت");
    assert.ok(remote.body.data.some(job => job.id === "bayt_904"));
    assert.ok(remote.body.data.every(job => job.workMode === "remote"));
    assert.ok(remote.body.data.every(job => job.regionKey === "remote"));

    const byRegion = await getJson(app.base, `/api/jobs?region=makkah&pageSize=50`);
    assert.ok(byRegion.body.data.some(job => job.id === "bayt_901"));
    assert.ok(byRegion.body.data.every(job => job.regionKey === "makkah"));

    const byCity = await getJson(app.base, `/api/jobs?city=${encodeURIComponent("جدة")}&pageSize=50`);
    assert.ok(byCity.body.data.some(job => job.id === "bayt_901"));

    const tamheer = await getJson(app.base, `/api/jobs?q=${encodeURIComponent("تمهير")}&pageSize=50`);
    assert.ok(tamheer.body.data.some(job => job.id === "bayt_903"), "وظيفة تمهير تظهر في البحث");
    assert.ok(tamheer.body.data.every(job => job.employmentType === "internship"), "نتائج تمهير كلها تدريب");

    const arabic = await getJson(app.base, `/api/jobs?q=${encodeURIComponent("مهندس")}&pageSize=50`);
    assert.ok(arabic.body.data.some(job => job.id === "bayt_902"), "البحث العربي يعمل");

    for (const job of all.body.data) {
      assert.match(job.applicationUrl, /^https:\/\//, "رابط تقديم أصلي");
      assert.ok(job.workModeAr, "نوع العمل معروض");
    }
  } finally {
    await app.close();
  }
});

/* ---------------- المدن الكاملة، ترتيب الأحدث، وصحة التاريخ والرابط ---------------- */

const datedProvider = async () => {
  const make = (id, title, postedAt) => ({
    id,
    title,
    company: `شركة ${id}`,
    workMode: "remote",
    locationRestrictions: ["Saudi Arabia"],
    employmentTypeRaw: "Full-Time",
    seniorityRaw: [],
    categories: ["Accounting"],
    descriptionHtml: "<p>وصف وظيفة للاختبار.</p>",
    applicationUrl: `https://example.com/apply/${id}`,
    sourceUrl: `https://example.com/jobs/${id}`,
    sourceLabel: "Himalayas",
    sourceLabelAr: "هيمالايا",
    source: "himalayas",
    postedAt,
  });
  const jobs = [
    make("dt_new", "محاسب أول", new Date(Date.now() - 86400000).toISOString()),
    make("dt_mid", "محاسب ثان", new Date(Date.now() - 5 * 86400000).toISOString()),
    make("dt_old", "محاسب ثالث", new Date(Date.now() - 20 * 86400000).toISOString()),
    make("dt_none", "محاسب رابع", null),
    make("dt_bad", "محاسب خامس", "ليس تاريخًا"),
    make("dt_future", "محاسب سادس", new Date(Date.now() + 30 * 86400000).toISOString()),
  ];
  return { jobs, sources: [{ name: "مصدر اختبار", key: "test", count: jobs.length, error: null }] };
};

test("فلتر المدينة يشمل جميع مدن المملكة ويعرض وظائف المدينة المختارة", async () => {
  const app = await startApp(saudiProvider);
  try {
    const all = await getJson(app.base, "/api/jobs?pageSize=50");
    const groups = all.body.facets.cityGroups;
    assert.ok(groups.length >= 13, "كل مناطق المملكة متاحة في فلتر المدينة");
    const cities = groups.flatMap(group => group.cities);
    assert.ok(cities.length >= 40, "قائمة المدن السعودية كاملة");
    const makkah = groups.find(group => group.label.includes("مكة"));
    assert.ok(makkah, "مدن منطقة مكة متاحة");
    assert.ok(makkah.cities.some(city => city.value === "جدة"));
    assert.ok(cities.some(city => city.count === 0), "المدن بدون وظائف تظهر أيضًا للبحث");

    const byCity = await getJson(app.base, `/api/jobs?city=${encodeURIComponent("جدة")}&pageSize=50`);
    assert.ok(byCity.body.total > 0);
    assert.ok(byCity.body.data.every(job => job.cityAr === "جدة"), "النتائج مطابقة للمدينة المختارة");

    const remote = await getJson(app.base, `/api/jobs?city=${encodeURIComponent("عن بُعد")}&pageSize=50`);
    assert.ok(remote.body.data.every(job => job.workMode === "remote"));
  } finally {
    await app.close();
  }
});

test("الترتيب من الأحدث افتراضيًا والوظائف بلا تاريخ في الآخر", async () => {
  const app = await startApp(datedProvider);
  try {
    const newest = await getJson(app.base, "/api/jobs?pageSize=50");
    assert.equal(newest.body.total, 6);
    const ids = newest.body.data.map(job => job.id);
    assert.deepEqual(ids.slice(0, 3), ["dt_new", "dt_mid", "dt_old"], "الأحدث أولًا حسب تاريخ النشر الحقيقي");
    assert.ok(ids.indexOf("dt_none") > 2 && ids.indexOf("dt_bad") > 2, "بلا تاريخ نشر تبقى في الآخر");
    assert.equal(newest.body.data.find(job => job.id === "dt_bad").postedAt, null, "لا يُخترع تاريخ للنشر");
    assert.equal(newest.body.data.find(job => job.id === "dt_future").postedAt, null, "تاريخ مستقبلي غير مقبول");

    const oldest = await getJson(app.base, "/api/jobs?sort=oldest&pageSize=50");
    assert.equal(oldest.body.data[0].id, "dt_old", "خيار الأقدم يعمل");
  } finally {
    await app.close();
  }
});

test("الوظائف ذات رابط تقديم غير صالح لا تُعرض", async () => {
  const provider = async () => {
    const jobs = [
      { ...rawJobs[0], id: "bad_url", title: "وظيفة برابط خاطئ", applicationUrl: "javascript:alert(1)" },
      { ...rawJobs[0], id: "no_url", title: "وظيفة بلا رابط", applicationUrl: "" },
      { ...rawJobs[0], id: "good_url", title: "وظيفة برابط صحيح" },
    ];
    return { jobs, sources: [{ name: "مصدر اختبار", key: "test", count: jobs.length, error: null }] };
  };
  const app = await startApp(provider);
  try {
    const body = (await getJson(app.base, "/api/jobs?pageSize=50")).body;
    assert.equal(body.total, 1, "يُعرض فقط ما له رابط تقديم صحيح");
    assert.equal(body.data[0].id, "good_url");
    assert.match(body.data[0].applicationUrl, /^https:\/\//);
  } finally {
    await app.close();
  }
});
