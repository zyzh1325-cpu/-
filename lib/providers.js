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
    remote: true,
  };
}

export async function fetchJobicy({ count = 50 } = {}) {
  const payload = await getJson(`https://jobicy.com/api/v2/remote-jobs?count=${count}&geo=anywhere`);
  const jobs = Array.isArray(payload.jobs) ? payload.jobs : [];
  return jobs.map(normalizeJobicyJob).filter(Boolean);
}

/* --------------------------------- التجميع --------------------------------- */

export async function fetchAllSources() {
  const results = await Promise.allSettled([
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
