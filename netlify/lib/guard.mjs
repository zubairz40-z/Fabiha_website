/* =========================================================
   WRONG-PASSWORD PROTECTION

   - 5 wrong passwords within 15 minutes from one connection
     -> that connection must wait 15 minutes.
   - 30 wrong passwords within an hour across the whole site
     (someone guessing from many places) -> sign-in pauses for
     15 minutes for everyone.
   Counts are kept in Netlify Blobs so they hold across all
   server instances. IP addresses are stored only as a keyed
   hash, never in plain form.
   ========================================================= */
import { getStore } from '@netlify/blobs';
import { createHash } from 'node:crypto';

const MINUTE = 60 * 1000;
export const LIMITS = {
  perClient: { max: 5, windowMs: 15 * MINUTE, lockMs: 15 * MINUTE },
  global: { max: 30, windowMs: 60 * MINUTE, lockMs: 15 * MINUTE }
};

// If Netlify Blobs is not available, fall back to memory (still limits, but only per server instance).
const memory = new Map();
let warned = false;
function store() {
  try {
    const s = getStore({ name: 'login-guard', consistency: 'strong' });
    return {
      get: (k) => s.get(k, { type: 'json' }),
      set: (k, v) => s.setJSON(k, v),
      del: (k) => s.delete(k)
    };
  } catch (error) {
    if (!warned) { console.warn('[guard] Netlify Blobs unavailable, using memory:', error.message); warned = true; }
    return {
      get: async (k) => memory.get(k) || null,
      set: async (k, v) => { memory.set(k, v); },
      del: async (k) => { memory.delete(k); }
    };
  }
}

async function safe(fn, fallback) {
  try { return await fn(); } catch (error) {
    if (!warned) { console.warn('[guard] storage error, using memory:', error.message); warned = true; }
    return fallback();
  }
}

export function clientKey(ip, secret) {
  return 'client-' + createHash('sha256').update(String(secret)).update('|').update(String(ip || 'unknown')).digest('hex').slice(0, 40);
}

const fresh = (record, windowMs, now) => ({
  fails: (record && Array.isArray(record.fails) ? record.fails : []).filter((t) => now - t < windowMs),
  lockedUntil: record && record.lockedUntil > now ? record.lockedUntil : 0
});

/** Before checking a password: is sign-in currently paused for this client (or everyone)? */
export async function checkLock(key) {
  const s = store();
  const now = Date.now();
  const [client, global] = await Promise.all([
    safe(() => s.get(key), () => memory.get(key) || null),
    safe(() => s.get('global'), () => memory.get('global') || null)
  ]);
  const until = Math.max(client && client.lockedUntil > now ? client.lockedUntil : 0, global && global.lockedUntil > now ? global.lockedUntil : 0);
  return until ? { locked: true, retryAfterMs: until - now } : { locked: false };
}

/** After a wrong password. Returns whether this attempt caused a lock. */
export async function recordFailure(key) {
  const s = store();
  const now = Date.now();
  let lockedNow = false;
  for (const [k, limit] of [[key, LIMITS.perClient], ['global', LIMITS.global]]) {
    const record = fresh(await safe(() => s.get(k), () => memory.get(k) || null), limit.windowMs, now);
    record.fails.push(now);
    if (record.fails.length >= limit.max) {
      record.lockedUntil = now + limit.lockMs;
      record.fails = [];
      lockedNow = true;
    }
    await safe(() => s.set(k, record), () => memory.set(k, record));
  }
  return { lockedNow };
}

/** After a correct password: forget this client's mistakes. */
export async function clearFailures(key) {
  const s = store();
  await safe(() => s.del(key), () => memory.delete(key));
}
