/* =========================================================
   Owner Edit Mode — loaded ONLY after the server confirmed
   this browser belongs to the signed-in owner (see loader.js).

   Adds, right where the content appears:
     - writing & book cards  -> Edit · Delete  (books also: Move to shelf)
     - page sections          -> Edit
     - lists                  -> "+ New writing" / "+ Add a book"
     - Writings page          -> her unpublished drafts
   plus a floating toolbar. Visitors never load this file.
   ========================================================= */
import { h } from '../render.js';
import { api } from './api.js';
import { toast, confirmDialog } from './ui.js';
import {
  openPostEditor, openPostsManager, openBookEditor, openCategoriesManager,
  openSectionEditor, SECTION_TITLES
} from './editors.js';

const SHELF_LABELS = { reading: 'Currently reading', read: 'Read', want: 'Want to read' };

/** Run an action with friendly error handling. */
async function open(action) {
  try {
    await action();
  } catch (error) {
    console.error(error);
    toast(error.message || 'Something went wrong. Please try again.', { error: true, ms: 6000 });
  }
}

const isPostPage = () => document.body.dataset.page === 'post';
const reload = (url) => setTimeout(() => { if (url) location.href = url; else location.reload(); }, 600);

/* ---------- Delete & move (cards) ---------- */

function titleOf(el) {
  return el.dataset.title || (el.querySelector('h1, h2, h3') || {}).textContent || 'this item';
}

async function deleteItem(type, id, title) {
  const isPost = type === 'post';
  const ok = await confirmDialog({
    title: `Delete “${title.trim()}”?`,
    message: isPost
      ? 'The writing will be removed from the website and cannot be recovered.'
      : 'The book will be removed from your Bookshelf (and from the homepage card if it was there).',
    confirmLabel: isPost ? 'Delete writing' : 'Delete book',
    danger: true
  });
  if (!ok) return;
  await api.remove(type, id);
  toast(isPost ? 'Writing deleted.' : 'Book deleted.');
  reload(isPost && isPostPage() ? '/writings/' : null);
}

async function moveBook(id, status) {
  const { doc } = await api.get('book', { id });
  if (!doc) throw new Error('This book could not be found.');
  const { _id, _type, _rev, _createdAt, _updatedAt, _status, ...fields } = doc;
  await api.save('book', { ...fields, status }, id);
  toast('Moved to “' + SHELF_LABELS[status] + '”.');
  reload();
}

function cardTools(el, kind, id) {
  const edit = h('button', { type: 'button', class: 'owner-tool', title: kind === 'post' ? 'Edit this writing' : 'Edit this book' }, '✎ Edit');
  edit.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); open(() => (kind === 'post' ? openPostEditor(id) : openBookEditor(id))); });

  const del = h('button', { type: 'button', class: 'owner-tool owner-tool--danger', title: 'Delete' }, 'Delete');
  del.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); open(() => deleteItem(kind, id, titleOf(el))); });

  const tools = h('div', { class: 'owner-card-tools', role: 'group', 'aria-label': 'Owner tools for ' + titleOf(el).trim() }, edit);

  if (kind === 'book') {
    const move = h('select', { class: 'owner-tool owner-tool--select', 'aria-label': 'Move to shelf', title: 'Move to another shelf' },
      h('option', { value: '' }, 'Move to…'),
      Object.entries(SHELF_LABELS)
        .filter(([value]) => value !== el.dataset.status)
        .map(([value, label]) => h('option', { value }, label)));
    move.addEventListener('click', (e) => e.stopPropagation());
    move.addEventListener('change', () => { if (move.value) open(() => moveBook(id, move.value)); });
    tools.append(move);
  }
  tools.append(del);
  return tools;
}

/* ---------- Decorating the page ---------- */

function decorate() {
  document.querySelectorAll('[data-edit]:not([data-owner-ready])').forEach((el) => {
    const key = el.dataset.edit;
    const kind = key.slice(0, key.indexOf(':'));
    const id = key.slice(key.indexOf(':') + 1);
    el.dataset.ownerReady = '1';
    el.classList.add('owner-editable');

    if (kind === 'post' || kind === 'book') {
      el.prepend(cardTools(el, kind, id));
      return;
    }
    const name = 'Edit ' + (SECTION_TITLES[key] || 'this section');
    const btn = h('button', { type: 'button', class: 'owner-edit-btn', 'aria-label': name, title: name }, '✎ Edit');
    btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); open(() => openSectionEditor(key)); });
    el.prepend(btn);
  });

  // "Add" buttons sit just before the list they add to (so re-rendering the list never removes them)
  document.querySelectorAll('[data-add]:not([data-owner-ready])').forEach((el) => {
    el.dataset.ownerReady = '1';
    const [kind, status] = el.dataset.add.split(':');
    const label = kind === 'post' ? '+ New writing' : '+ Add a book to “' + (SHELF_LABELS[status] || 'the shelf') + '”';
    const btn = h('button', { type: 'button', class: 'owner-add-btn', style: 'margin-bottom:1.5rem' }, label);
    btn.addEventListener('click', () => open(kind === 'post' ? () => openPostEditor() : () => openBookEditor(null, { status })));
    el.before(btn);
  });
}

/* ---------- Writings page: her unpublished drafts ---------- */

async function showDrafts() {
  const list = document.querySelector('[data-post-list]');
  if (!list || document.querySelector('.owner-drafts')) return;
  const { list: posts } = await api.get('post');
  const drafts = posts.filter((p) => p.draft);
  if (!drafts.length) return;

  const rows = drafts.map((p) => {
    const label = p.published ? ['Published · unpublished changes', 'both'] : ['Draft — not public', 'draft'];
    const edit = h('button', { type: 'button', class: 'owner-tool' }, '✎ Edit');
    edit.addEventListener('click', () => open(() => openPostEditor(p.id)));
    const row = h('div', { class: 'owner-list__row', 'data-title': p.title || 'Untitled' },
      h('div', { class: 'owner-list__main' },
        h('p', { class: 'owner-list__title' }, String(p.title || 'Untitled').replace(/\*/g, '')),
        h('p', { class: 'owner-list__meta' }, h('span', { class: 'owner-badge owner-badge--' + label[1] }, label[0]), ' ', [p.category, p.publishedAt].filter(Boolean).join(' · '))),
      h('div', { class: 'flex flex-wrap gap-2' }, edit));
    if (!p.published) {
      const del = h('button', { type: 'button', class: 'owner-tool owner-tool--danger' }, 'Delete');
      del.addEventListener('click', () => open(() => deleteItem('post', p.id, p.title || 'Untitled')));
      row.lastChild.append(del);
    }
    return row;
  });

  list.before(h('section', { class: 'owner-drafts', 'aria-label': 'Your drafts' },
    h('p', { class: 'owner-drafts__title' }, 'Your drafts', h('span', { class: 'owner-hint', style: 'margin:0 0 0 .75rem' }, 'Only you can see these.')),
    h('div', { class: 'owner-list' }, rows)));
}

/* ---------- Toolbar ---------- */

function viewAsVisitor() {
  // Hides the owner tools in this browser; you stay signed in. Return via the Admin link.
  document.cookie = 'fn_owner=; Max-Age=0; Path=/; SameSite=Strict';
  location.href = location.pathname;
}

async function logOut() {
  try { await fetch('/api/logout', { method: 'POST', credentials: 'same-origin' }); } catch { /* cookie is cleared below anyway */ }
  document.cookie = 'fn_owner=; Max-Age=0; Path=/; SameSite=Strict';
  location.href = '/';
}

function toolbar(session) {
  const item = (label, action, accent = false) => {
    const b = h('button', { type: 'button', class: 'owner-bar__btn' + (accent ? ' owner-bar__btn--accent' : '') }, label);
    b.addEventListener('click', () => open(action));
    return b;
  };
  const bar = h('nav', { class: 'owner-bar', 'aria-label': 'Owner tools' },
    h('span', { class: 'owner-bar__label' }, 'Owner mode'),
    item('+ New writing', () => openPostEditor(), true),
    item('Writings', () => openPostsManager()),
    item('+ Add book', () => openBookEditor(null, { status: 'reading' })),
    item('Categories', () => openCategoriesManager()),
    item('Site settings', () => openSectionEditor('site:footer')),
    item('View as visitor', async () => viewAsVisitor()),
    session.mode === 'session' ? item('Log out', () => logOut()) : null
  );
  document.body.append(bar);
  document.body.style.paddingBottom = '5rem'; // the toolbar never covers the footer
}

/* ---------- Start ---------- */

export function start(session) {
  document.documentElement.classList.add('owner-mode');
  toolbar(session);
  decorate();
  if (document.body.dataset.page === 'writings') open(showDrafts);

  // Content arrives a moment later (from Sanity) — decorate it as it appears
  let pending = null;
  new MutationObserver(() => {
    clearTimeout(pending);
    pending = setTimeout(decorate, 60);
  }).observe(document.body, { childList: true, subtree: true });
}
