/* =========================================================
   WHO IS ALLOWED TO EDIT?  — the single place that decides.

   Phase 5: only a browser holding a valid, signed, unexpired
   session cookie (issued after the correct password at /admin/)
   is the owner. This is the same on your computer and on the
   live website — there is no "test mode" any more.
   Every /api route calls getOwner() on every request.
   ========================================================= */
import { authConfig, cookieNames, readCookie, readSessionToken } from './session.mjs';

export function getOwner(request) {
  const cfg = authConfig();
  if (!cfg.ok) return { owner: false, mode: 'not-configured', problem: cfg.problem };
  const { session } = cookieNames(request);
  const data = readSessionToken(readCookie(request, session), cfg);
  return data
    ? { owner: true, mode: 'session', expiresAt: data.exp * 1000 }
    : { owner: false, mode: 'signed-out' };
}

/** Changes must come from a page on this same site (blocks other websites from sending them). */
export function isSameOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}
