/* =========================================================
   Owner Edit Mode loader — on every page.

   For visitors this does NOTHING: no request, no extra code.
   Only when the "fn_owner" hint cookie exists does it ask the
   SERVER whether this browser really belongs to the owner.
   Only a "yes" from the server loads the editing tools.

   The cookie is just a hint to avoid needless requests — it
   grants nothing. Every save/upload/delete is checked again
   on the server (netlify/lib/auth.js).
   ========================================================= */
(function () {
  'use strict';
  if (!/(?:^|;\s*)fn_owner=1/.test(document.cookie)) return;

  fetch('/api/session', { credentials: 'same-origin', cache: 'no-store' })
    .then(function (res) { return res.ok ? res.json() : null; })
    .then(function (session) {
      if (session && session.owner) {
        return import('/js/owner/owner-mode.js').then(function (mod) { mod.start(session); });
      }
      // Not (or no longer) the owner: remove the hint quietly
      document.cookie = 'fn_owner=; Max-Age=0; Path=/; SameSite=Strict';
    })
    .catch(function () { /* stay in visitor mode */ });
})();
