import crypto from "node:crypto";

const KEY_LENGTH = 64;
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(password, salt, KEY_LENGTH).toString("hex");
  return { salt, hash };
}

export function verifyPassword(password, salt, hash) {
  try {
    const candidate = crypto.scryptSync(password, salt, KEY_LENGTH);
    const expected = Buffer.from(String(hash), "hex");
    return expected.length === candidate.length && crypto.timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

export function createToken() {
  return crypto.randomBytes(32).toString("base64url");
}

export function tokenHash(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

export function newId(prefix) {
  return `${prefix}_${crypto.randomBytes(9).toString("hex")}`;
}

/** حد بسيط لمعدل الطلبات في الذاكرة لحماية نقاط الدخول والتسجيل. */
export function createRateLimiter({ windowMs = 10 * 60 * 1000, max = 20 } = {}) {
  const buckets = new Map();
  return {
    check(key) {
      const now = Date.now();
      const bucket = buckets.get(key);
      if (!bucket || bucket.resetAt <= now) {
        buckets.set(key, { count: 1, resetAt: now + windowMs });
        return true;
      }
      bucket.count += 1;
      return bucket.count <= max;
    },
    reset(key) {
      buckets.delete(key);
    },
  };
}
