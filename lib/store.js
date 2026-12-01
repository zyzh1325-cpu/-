import fs from "node:fs";
import path from "node:path";

function readJson(file, fallback) {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : structuredClone(fallback);
  } catch {
    return structuredClone(fallback);
  }
}

function writeJson(file, value) {
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value));
  fs.renameSync(tmp, file);
}

function normalizeDb(db) {
  return {
    version: 1,
    users: Array.isArray(db.users) ? db.users : [],
    sessions: db.sessions && typeof db.sessions === "object" ? db.sessions : {},
    saved: db.saved && typeof db.saved === "object" ? db.saved : {},
    meta: db.meta && typeof db.meta === "object" ? db.meta : {},
  };
}

function normalizeJobsCache(cache) {
  return {
    updatedAt: typeof cache.updatedAt === "string" ? cache.updatedAt : null,
    jobs: Array.isArray(cache.jobs) ? cache.jobs : [],
    sources: Array.isArray(cache.sources) ? cache.sources : [],
  };
}

/**
 * تخزين محلي بسيط (JSON) للحسابات والجلسات والمفضلة، وملف منفصل لبيانات الوظائف.
 * لا يحتوي على بيانات وهمية: ذاكرة الوظائف تُملأ من مزودي الوظائف الحقيقيين فقط.
 */
export function createStore(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  const dbFile = path.join(dataDir, "db.json");
  const jobsFile = path.join(dataDir, "jobs-cache.json");

  let db = normalizeDb(readJson(dbFile, {}));
  let jobs = normalizeJobsCache(readJson(jobsFile, {}));

  return {
    getDb() {
      return db;
    },
    saveDb() {
      writeJson(dbFile, db);
    },
    getJobsCache() {
      return jobs;
    },
    setJobsCache(next) {
      jobs = normalizeJobsCache(next);
      writeJson(jobsFile, jobs);
    },
  };
}
