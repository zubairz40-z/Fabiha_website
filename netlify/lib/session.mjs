/* =========================================================
   PASSWORD + SESSION  (server side only)

   Password:  only a scrypt HASH is stored (OWNER_PASSWORD_HASH),
              format  scrypt$N$r$p$<salt base64>$<hash base64>
              Create it with:  npm run set-password
   Session:   after a correct password the browser receives a
              signed cookie (HMAC-SHA256 with SESSION_SECRET):
                HttpOnly  – page scripts cannot read it
                Secure    – only sent over https (on the live site)
                SameSite=Strict – not sent by other websites
              It expires after 12 hours. Changing the password
              (or SESSION_SECRET) signs every old session out.
   ========================================================= */
import { scrypt as scryptCb, randomBytes, createHmac, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb);

export const SESSION_HOURS = 12;
const SESSION_SECONDS = SESSION_HOURS * 60 * 60;
const MAX_PASSWORD_LENGTH = 256; // longer input is refused (protects the server from huge inputs)

/* ---------- configuration ---------- */

export function authConfig() {
  const hash = (process.env.OWNER_PASSWORD_HASH || '').trim();
  const secret = (process.env.SESSION_SECRET || '').trim();
  const parsed = parseHash(hash);
  return {
    ok: Boolean(parsed) && secret.length >= 32,
    parsed,
    secret,
    problem: !parsed
      ? 'The owner password has not been set up yet (OWNER_PASSWORD_HASH).'
      : secret.length < 32 ? 'The session secret is missing or too short (SESSION_SECRET).' : ''
  };
}

/* ---------- password hashing ---------- */

const SCRYPT = { N: 32768, r: 8, p: 1, keylen: 64 };
const scryptOptions = (N, r, p) => ({ N, r, p, maxmem: 256 * N * r });

/** Used by scripts/set-password.mjs */
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(password.normalize('NFKC'), salt, SCRYPT.keylen, scryptOptions(SCRYPT.N, SCRYPT.r, SCRYPT.p));
  return ['scrypt', SCRYPT.N, SCRYPT.r, SCRYPT.p, salt.toString('base64'), key.toString('base64')].join('$');
}

function parseHash(value) {
  const parts = String(value || '').split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return null;
  const [N, r, p] = parts.slice(1, 4).map(Number);
  const salt = Buffer.from(parts[4], 'base64');
  const key = Buffer.from(parts[5], 'base64');
  if (![N, r, p].every(Number.isInteger) || N < 16384 || salt.length < 16 || key.length < 32) return null;
  return { N, r, p, salt, key };
}

/** Constant-time comparison of the typed password with the stored hash. */
export async function verifyPassword(password, parsed) {
  if (typeof password !== 'string' || !password || password.length > MAX_PASSWORD_LENGTH || !parsed) return false;
  const key = await scrypt(password.normalize('NFKC'), parsed.salt, parsed.key.length, scryptOptions(parsed.N, parsed.r, parsed.p));
  return key.length === parsed.key.length && timingSafeEqual(key, parsed.key);
}

/* ---------- signed session cookie ---------- */

const b64url = (buf) => Buffer.from(buf).toString('base64url');

/** The signing key also depends on the password hash, so a new password ends all old sessions. */
function signingKey(cfg) {
  return createHash('sha256').update(cfg.secret).update('\0').update(process.env.OWNER_PASSWORD_HASH || '').digest();
}

function sign(payload, cfg) {
  return b64url(createHmac('sha256', signingKey(cfg)).update(payload).digest());
}

export function createSessionToken(cfg) {
  const now = Math.floor(Date.now() / 1000);
  const payload = b64url(JSON.stringify({ sub: 'owner', iat: now, exp: now + SESSION_SECONDS, n: b64url(randomBytes(9)) }));
  return { token: payload + '.' + sign(payload, cfg), expiresAt: (now + SESSION_SECONDS) * 1000 };
}

/** Returns the session data if the token is genuine and not expired, otherwise null. */
export function readSessionToken(token, cfg) {
  if (!cfg.ok || typeof token !== 'string' || token.length > 600) return null;
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(payload, cfg));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (data.sub !== 'owner' || typeof data.exp !== 'number' || data.exp * 1000 <= Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

/* ---------- cookies ---------- */

/** On https the cookie uses the strict "__Host-" form; on http://localhost (development) a plain name. */
export function cookieNames(request) {
  const secure = new URL(request.url).protocol === 'https:';
  return { session: secure ? '__Host-fn_session' : 'fn_session', secure };
}

export function readCookie(request, name) {
  const header = request.headers.get('cookie') || '';
  for (const part of header.split(/;\s*/)) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i) === name) return decodeURIComponent(part.slice(i + 1));
  }
  return null;
}

export function sessionCookies(request, token) {
  const { session, secure } = cookieNames(request);
  const flags = `Path=/; SameSite=Strict${secure ? '; Secure' : ''}`;
  return [
    `${session}=${encodeURIComponent(token)}; HttpOnly; Max-Age=${SESSION_SECONDS}; ${flags}`,
    // a harmless hint so pages know to check /api/session (grants nothing by itself)
    `fn_owner=1; Max-Age=${SESSION_SECONDS}; ${flags}`
  ];
}

export function clearedCookies(request) {
  const { session, secure } = cookieNames(request);
  const flags = `Path=/; SameSite=Strict${secure ? '; Secure' : ''}`;
  return [
    `${session}=; HttpOnly; Max-Age=0; ${flags}`,
    `fn_owner=; Max-Age=0; ${flags}`
  ];
}
