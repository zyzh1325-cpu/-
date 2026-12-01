import { fetchAllSources } from "./providers.js";
import {
  availabilityFor,
  buildArabicSummary,
  cleanHtml,
  detectCity,
  excerpt,
  experienceBucket,
  formatSalaryAr,
  mapEmploymentType,
  mapField,
  mapSeniority,
  normalizeArabic,
  translatePlaces,
  translateTitle,
} from "./arabic.js";
import { REGIONS, canonicalCity, findSaudiRegion, regionForCity } from "./regions.js";

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_JOB_AGE_DAYS = 60;
const MAX_JOBS = 1500;

export const WORK_MODE_LABELS = { onsite: "حضوري", remote: "عن بُعد", hybrid: "هجين" };
export const EMPLOYMENT_LABELS = {
  fulltime: "دوام كامل",
  parttime: "دوام جزئي",
  internship: "تدريب وتمهير",
  contract: "عقد",
  temporary: "مؤقت",
};

/** نوع العمل الحقيقي: من المصدر إن ذكره، وإلا يُستنتج من نص الإعلان فقط. */
function normalizeWorkMode(raw) {
  const explicit = String(raw.workMode || "").toLowerCase();
  if (["onsite", "remote", "hybrid"].includes(explicit)) return explicit;
  const text = [raw.title, raw.employmentTypeRaw, ...(raw.locationRestrictions || [])].join(" ");
  if (/remote|عن بعد|عن بُعد|work from home/i.test(text)) return "remote";
  if (/hybrid|هجين/i.test(text)) return "hybrid";
  return raw.remote ? "remote" : "onsite";
}

function normalizeEmploymentType(raw) {
  const text = String(raw.employmentTypeRaw || "");
  if (/part.?time|جزئي/i.test(text)) return "parttime";
  if (/intern|tamheer|تمهير|تدريب/i.test(text)) return "internship";
  if (/contract|عقد/i.test(text)) return "contract";
  if (/temporary|مؤقت/i.test(text)) return "temporary";
  if (/full.?time|كامل/i.test(text)) return "fulltime";
  if (raw.tamheer) return "internship";
  return "";
}

function daysAgoIso(days) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

function normalizePostedAt(value) {
  if (!value) return null;
  const date = new Date(value);
  const time = date.getTime();
  if (!Number.isFinite(time)) return null;
  if (time > Date.now() + 86400000) return null;
  return date.toISOString();
}

export function localize(raw) {
  const availability = availabilityFor(raw.locationRestrictions);
  if (!availability) return null;
  if (!/^https?:\/\//i.test(String(raw.applicationUrl || ""))) return null;
  const postedAt = normalizePostedAt(raw.postedAt);

  const fieldAr = mapField(raw.categories, raw.title);
  const typeAr = mapEmploymentType(raw.employmentTypeRaw);
  const seniority = mapSeniority(raw.seniorityRaw);
  const bucket = experienceBucket({
    levels: seniority.levels,
    employmentTypeRaw: String(raw.employmentTypeRaw || ""),
    title: raw.title,
  });
  const workMode = normalizeWorkMode(raw);
  const workModeAr = WORK_MODE_LABELS[workMode] || "";
  const employmentType = normalizeEmploymentType(raw);
  const tamheer = Boolean(raw.tamheer) || /تمهير/.test(String(raw.title || ""));
  const remoteJob = workMode === "remote";

  const regionHint = String(raw.regionText || "").trim();
  const region = regionForCity(regionHint) || regionForCity(raw.cityAr) || findSaudiRegion(regionHint, raw.cityAr, raw.title);
  let cityAr = remoteJob ? "عن بُعد" : canonicalCity(raw.cityAr) || detectCity(raw.title, ...(raw.locationRestrictions || [])) || "";
  if (!cityAr) cityAr = region?.nameAr || "غير محدد";
  const regionAr = remoteJob ? "عن بُعد" : region?.nameAr || "";
  const regionKey = remoteJob ? "remote" : region?.key || "";
  const locationDetailAr = remoteJob
    ? translatePlaces(raw.locationRestrictions).join("، ") || "عن بُعد"
    : [cityAr, regionAr].filter((value, index, list) => value && list.indexOf(value) === index).join("، ") || "السعودية";
  const descriptionOriginal = cleanHtml(raw.descriptionHtml);
  const titleAr = translateTitle(raw.title) || String(raw.title ?? "").trim();

  const job = {
    id: raw.id,
    sourceId: raw.sourceId,
    source: raw.source,
    sourceLabel: raw.sourceLabel,
    sourceLabelAr: raw.sourceLabelAr,
    sourceUrl: raw.sourceUrl,
    applicationUrl: raw.applicationUrl,
    title: raw.title,
    titleAr,
    company: raw.company,
    companyLogo: raw.companyLogo || "",
    logo: String(raw.company || "و").trim().slice(0, 1),
    cityAr,
    regionAr,
    regionKey,
    workMode,
    workModeAr,
    employmentType,
    employmentTypeAr: EMPLOYMENT_LABELS[employmentType] || "",
    tamheer,
    locationDetailAr,
    availability: availability.key,
    availabilityAr: availability.label,
    fieldAr,
    typeAr,
    experienceAr: seniority.label,
    experienceLevel: bucket,
    salaryAr: formatSalaryAr(raw.salary || {}),
    postedAt,
    descriptionOriginal: excerpt(descriptionOriginal, 4000),
    descriptionExcerpt: excerpt(descriptionOriginal, 400),
  };
  job.descriptionAr = buildArabicSummary(job);
  job.searchText = normalizeArabic(
    [
      job.title,
      job.titleAr,
      job.company,
      job.cityAr,
      job.regionAr,
      job.workModeAr,
      job.employmentTypeAr,
      job.tamheer ? "تمهير تدريب" : "",
      job.fieldAr,
      job.typeAr,
      job.experienceAr,
      job.availabilityAr,
      job.locationDetailAr,
      job.descriptionExcerpt,
    ].join(" ")
  );
  return job;
}

function dedupe(jobs) {
  const byId = new Map();
  for (const job of jobs) {
    if (!job || !job.id) continue;
    if (!byId.has(job.id)) byId.set(job.id, job);
  }
  const byIdentity = new Map();
  for (const job of byId.values()) {
    const key = `${normalizeArabic(job.title)}|${normalizeArabic(job.company)}`;
    const existing = byIdentity.get(key);
    if (!existing || new Date(job.postedAt || 0) > new Date(existing.postedAt || 0)) {
      byIdentity.set(key, job);
    }
  }
  return [...byIdentity.values()];
}

function isFresh(job) {
  if (!job.postedAt) return true;
  return new Date(job.postedAt).getTime() >= new Date(daysAgoIso(MAX_JOB_AGE_DAYS)).getTime();
}

function countFacets(jobs, key) {
  const counts = new Map();
  for (const job of jobs) {
    const value = job[key];
    if (!value || value === "غير محدد") continue;
    counts.set(value, (counts.get(value) || 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ar"))
    .map(([value, count]) => ({ value, label: value, count }));
}

function buildFacets(jobs) {
  const regionCounts = new Map();
  const cityCounts = new Map();
  for (const job of jobs) {
    if (job.regionKey && job.regionKey !== "remote") {
      regionCounts.set(job.regionKey, (regionCounts.get(job.regionKey) || 0) + 1);
    }
    if (job.cityAr && job.cityAr !== "غير محدد" && job.cityAr !== "عن بُعد") {
      const entry = cityCounts.get(job.cityAr) || { value: job.cityAr, label: job.cityAr, count: 0, regionKey: job.regionKey };
      entry.count += 1;
      cityCounts.set(job.cityAr, entry);
    }
  }
  const cities = [...cityCounts.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "ar"));
  const remoteCount = jobs.filter(job => job.workMode === "remote").length;
  if (remoteCount) cities.push({ value: "عن بُعد", label: "عن بُعد", count: remoteCount, regionKey: "remote" });
  const regions = REGIONS.map(region => ({
    value: region.key,
    label: region.nameAr,
    count: regionCounts.get(region.key) || 0,
  }));
  if (remoteCount) regions.push({ value: "remote", label: "عن بُعد (كل المناطق)", count: remoteCount });
  const cityGroups = REGIONS.map(region => ({
    value: region.key,
    label: `منطقة ${region.nameAr}`,
    cities: region.cities.map(city => ({
      value: city,
      label: city,
      count: cityCounts.get(city)?.count || 0,
    })),
  })).filter(group => group.cities.length);
  if (remoteCount) {
    cityGroups.push({
      value: "remote",
      label: "عن بُعد",
      cities: [{ value: "عن بُعد", label: "عن بُعد (كل المدن)", count: remoteCount }],
    });
  }
  const modes = [
    { value: "onsite", label: "حضوري", count: jobs.filter(job => job.workMode === "onsite").length },
    { value: "remote", label: "عن بُعد", count: remoteCount },
    { value: "hybrid", label: "هجين", count: jobs.filter(job => job.workMode === "hybrid").length },
    { value: "parttime", label: "دوام جزئي", count: jobs.filter(job => job.employmentType === "parttime").length },
  ];
  return {
    cities: cities.map(({ value, label, count }) => ({ value, label, count })),
    cityGroups,
    regions,
    modes,
    fields: countFacets(jobs, "fieldAr"),
    types: countFacets(jobs, "typeAr"),
    sources: countFacets(jobs, "sourceLabel"),
  };
}

export function createJobService({ store, provider = fetchAllSources, log = console, now = () => Date.now() }) {
  let refreshing = null;
  let lastError = null;

  function readCache() {
    return store.getJobsCache();
  }

  function refresh({ force = false } = {}) {
    if (refreshing) return refreshing;
    const cache = readCache();
    const age = cache.updatedAt ? now() - new Date(cache.updatedAt).getTime() : Number.POSITIVE_INFINITY;
    if (!force && age < CACHE_TTL_MS && cache.jobs.length) return Promise.resolve(cache);

    refreshing = (async () => {
      try {
        const { jobs: rawJobs, sources } = await provider();
        const localized = rawJobs.map(localize).filter(Boolean);
        const merged = dedupe([...localized, ...cache.jobs.filter(isFresh)]);
        merged.sort((a, b) => new Date(b.postedAt || 0) - new Date(a.postedAt || 0));
        const next = {
          updatedAt: new Date(now()).toISOString(),
          jobs: merged.slice(0, MAX_JOBS),
          sources,
        };
        store.setJobsCache(next);
        lastError = null;
        log.info?.(`[masar] تحديث الوظائف: ${localized.length} جديدة، ${next.jobs.length} إجمالي`);
        return next;
      } catch (error) {
        lastError = String(error?.message || error);
        log.error?.(`[masar] فشل تحديث الوظائف: ${lastError}`);
        return readCache();
      } finally {
        refreshing = null;
      }
    })();
    return refreshing;
  }

  function allJobs() {
    return readCache().jobs;
  }

  function search(filters = {}) {
    const page = Math.max(1, Number(filters.page) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(filters.pageSize) || 6));
    const q = normalizeArabic(filters.q || "");
    const city = String(filters.city || "").trim();
    const field = String(filters.field || "").trim();
    const type = String(filters.type || "").trim();
    const experience = String(filters.experience || "").trim();
    const source = String(filters.source || "").trim();
    const region = String(filters.region || "").trim();
    const mode = String(filters.mode || "").trim();

    let results = allJobs().filter(job => {
      if (q && !job.searchText.includes(q)) return false;
      if (region && job.regionKey !== region) return false;
      if (city && job.cityAr !== city && job.availabilityAr !== city && job.locationDetailAr !== city) return false;
      if (mode === "parttime" ? job.employmentType !== "parttime" : mode && job.workMode !== mode) return false;
      if (field && job.fieldAr !== field) return false;
      if (type && job.typeAr !== type) return false;
      if (experience && job.experienceLevel !== experience) return false;
      if (source && job.sourceLabel !== source) return false;
      return true;
    });

    results = results.sort((a, b) => {
      const aTime = a.postedAt ? new Date(a.postedAt).getTime() : 0;
      const bTime = b.postedAt ? new Date(b.postedAt).getTime() : 0;
      /* الوظائف بلا تاريخ نشر حقيقي تُعرض في الآخر دائمًا، ولا تُقدَّر بتواريخ وهمية. */
      if (!Number.isFinite(aTime) || aTime <= 0) return bTime > 0 ? 1 : 0;
      if (!Number.isFinite(bTime) || bTime <= 0) return -1;
      return filters.sort === "oldest" ? aTime - bTime : bTime - aTime;
    });

    const total = results.length;
    const start = (page - 1) * pageSize;
    const cache = readCache();
    return {
      data: results.slice(start, start + pageSize),
      total,
      page,
      pageSize,
      updatedAt: cache.updatedAt,
      sources: cache.sources,
      error: lastError,
      facets: buildFacets(allJobs()),
    };
  }

  function getJob(id) {
    return allJobs().find(job => job.id === String(id)) || null;
  }

  function companies(limit = 12) {
    const counts = new Map();
    for (const job of allJobs()) {
      const entry = counts.get(job.company) || { name: job.company, logo: job.logo, count: 0 };
      entry.count += 1;
      counts.set(job.company, entry);
    }
    return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, limit);
  }

  function stats() {
    const cache = readCache();
    return { jobs: cache.jobs.length, updatedAt: cache.updatedAt, sources: cache.sources, error: lastError };
  }

  return { refresh, search, getJob, companies, stats, allJobs };
}
