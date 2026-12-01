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

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_JOB_AGE_DAYS = 150;
const MAX_JOBS = 1500;

function daysAgoIso(days) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

export function localize(raw) {
  const availability = availabilityFor(raw.locationRestrictions);
  if (!availability) return null;

  const fieldAr = mapField(raw.categories, raw.title);
  const typeAr = mapEmploymentType(raw.employmentTypeRaw);
  const seniority = mapSeniority(raw.seniorityRaw);
  const bucket = experienceBucket({
    levels: seniority.levels,
    employmentTypeRaw: String(raw.employmentTypeRaw || ""),
    title: raw.title,
  });
  const cityAr = detectCity(raw.title, ...(raw.locationRestrictions || [])) || "عن بعد";
  const locationDetailAr = translatePlaces(raw.locationRestrictions).join("، ") || "عالميًا";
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
    locationDetailAr,
    availability: availability.key,
    availabilityAr: availability.label,
    fieldAr,
    typeAr,
    experienceAr: seniority.label,
    experienceLevel: bucket,
    salaryAr: formatSalaryAr(raw.salary || {}),
    postedAt: raw.postedAt,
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

    let results = allJobs().filter(job => {
      if (q && !job.searchText.includes(q)) return false;
      if (city && job.cityAr !== city && job.availabilityAr !== city && job.locationDetailAr !== city) return false;
      if (field && job.fieldAr !== field) return false;
      if (type && job.typeAr !== type) return false;
      if (experience && job.experienceLevel !== experience) return false;
      if (source && job.sourceLabel !== source) return false;
      return true;
    });

    results = results.sort((a, b) => {
      const diff = new Date(b.postedAt || 0) - new Date(a.postedAt || 0);
      return filters.sort === "oldest" ? -diff : diff;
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
      facets: {
        cities: countFacets(allJobs(), "cityAr"),
        fields: countFacets(allJobs(), "fieldAr"),
        types: countFacets(allJobs(), "typeAr"),
        sources: countFacets(allJobs(), "sourceLabel"),
      },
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
