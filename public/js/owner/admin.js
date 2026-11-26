/* =========================================================
   /admin/ — Fabiha's sign-in page.
   The password is sent once to the server (/api/login), checked
   there against the stored scrypt hash, and a secure session
   cookie comes back. Nothing secret is kept in this script.
   ========================================================= */
import { h } from '../render.js';

const status = document.querySelector('[data-admin-status]');
const form = document.querySelector('[data-admin-form]');
const input = document.querySelector('#admin-password');
const errorBox = document.querySelector('[data-admin-error]');
const signedIn = document.querySelector('[data-admin-signedin]');

const show = (...children) => status.replaceChildren(...children);
const goToSite = () => { location.href = '/'; };

function setError(message) {
  errorBox.textContent = message || '';
  errorBox.hidden = !message;
  input.closest('div').classList.toggle('has-error', Boolean(message));
}

async function session() {
  try {
    const response = await fetch('/api/session', { credentials: 'same-origin', cache: 'no-store' });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

function showSignedIn(expiresAt) {
  const until = expiresAt ? new Date(expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
  show(h('p', {}, h('span', { class: 'owner-badge owner-badge--live' }, 'Signed in'), until ? '  until ' + until : ''));
  form.hidden = true;
  signedIn.hidden = false;
}

function showForm() {
  show(h('p', {}, 'Please enter your password to start writing.'));
  signedIn.hidden = true;
  form.hidden = false;
  input.focus();
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  setError('');
  const password = input.value;
  if (!password) return setError('Please enter your password.');
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = 'Signing in…';
  try {
    const response = await fetch('/api/login', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password })
    });
    const data = await response.json().catch(() => ({}));
    if (response.ok && data.owner) {
      input.value = '';
      goToSite();
      return;
    }
    setError(data.error || 'Sign-in did not work. Please try again.');
    input.select();
  } catch {
    setError('Could not reach the website server. Check your connection and try again.');
  } finally {
    button.disabled = false;
    button.textContent = 'Sign in';
  }
});

document.querySelector('[data-admin-continue]').addEventListener('click', () => {
  // (re)show the editing tools on the pages; the session cookie itself is unchanged
  document.cookie = 'fn_owner=1; Path=/; Max-Age=43200; SameSite=Strict' + (location.protocol === 'https:' ? '; Secure' : '');
  goToSite();
});

document.querySelector('[data-admin-logout]').addEventListener('click', async () => {
  try { await fetch('/api/logout', { method: 'POST', credentials: 'same-origin' }); } catch { /* ignore */ }
  showForm();
  show(h('p', {}, 'You are signed out.'));
});

(async function start() {
  const s = await session();
  if (!s) {
    show(h('p', {}, 'The website server could not be reached.'),
      h('p', { class: 'owner-hint mt-2' }, 'On your computer, start the site with “npm run dev” and open http://localhost:8888/admin/'));
    return;
  }
  if (s.configured === false) {
    show(h('p', {}, 'Sign-in has not been set up yet.'),
      h('p', { class: 'owner-hint mt-2' }, 'Run “npm run set-password” on the computer that runs the site (and add the same settings in Netlify for the live site).'));
    return;
  }
  if (s.owner) showSignedIn(s.expiresAt);
  else showForm();
})();
