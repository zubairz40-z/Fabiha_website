/* =========================================================
   Shared pieces of the editing interface:
   the slide-in panel, confirmations and small messages.
   ========================================================= */
import { h } from '../render.js';

/* ---------- small messages ("Saved") ---------- */

export function toast(message, { error = false, ms = 3200 } = {}) {
  document.querySelectorAll('.owner-toast').forEach((t) => t.remove());
  const el = h('div', { class: 'owner-toast' + (error ? ' owner-toast--error' : ''), role: error ? 'alert' : 'status' }, message);
  document.body.append(el);
  setTimeout(() => el.remove(), ms);
}

/* ---------- confirmation dialog ---------- */

export function confirmDialog({ title, message, confirmLabel = 'Yes', danger = false }) {
  return new Promise((resolve) => {
    const dialog = h('dialog', { class: 'owner-confirm', 'aria-labelledby': 'owner-confirm-title' },
      h('h2', { id: 'owner-confirm-title' }, title),
      message ? h('p', {}, message) : null,
      h('div', { class: 'owner-confirm__actions' },
        h('button', { type: 'button', class: 'owner-btn owner-btn--ghost', value: 'no' }, 'Cancel'),
        h('button', { type: 'button', class: 'owner-btn ' + (danger ? 'owner-btn--primary owner-btn--danger-solid' : 'owner-btn--primary'), value: 'yes' }, confirmLabel)
      )
    );
    const finish = (answer) => { dialog.close(); dialog.remove(); resolve(answer); };
    dialog.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (btn) finish(btn.value === 'yes');
      else if (e.target === dialog) finish(false); // click outside
    });
    dialog.addEventListener('cancel', (e) => { e.preventDefault(); finish(false); });
    document.body.append(dialog);
    dialog.showModal();
    dialog.querySelector('button[value="no"]').focus();
  });
}

/* ---------- the slide-in editing panel ---------- */

let current = null;

/**
 * openPanel({ title, body: Element, actions: [Element], isDirty: () => bool })
 * Returns { close, setBusy, showErrors, clearErrors, body }
 */
export function openPanel({ title, body, actions = [], isDirty = () => false }) {
  if (current) current.forceClose();

  const alertBox = h('div', { class: 'owner-alert', role: 'alert', hidden: true });
  const panelBody = h('div', { class: 'owner-panel__body' }, alertBox, body);
  const closeBtn = h('button', { type: 'button', class: 'owner-panel__close', 'aria-label': 'Close' }, '×');
  const dialog = h('dialog', { class: 'owner-panel', 'aria-label': title },
    h('div', { class: 'owner-panel__head' }, h('h2', { class: 'owner-panel__title' }, title), closeBtn),
    panelBody,
    actions.length ? h('div', { class: 'owner-panel__foot' }, actions) : null
  );

  const previousFocus = document.activeElement;
  const forceClose = () => {
    dialog.close();
    dialog.remove();
    document.documentElement.style.overflow = '';
    if (current && current.dialog === dialog) current = null;
    if (previousFocus && previousFocus.focus) previousFocus.focus();
  };
  const tryClose = async () => {
    if (isDirty() && !(await confirmDialog({
      title: 'Leave without saving?',
      message: 'Your changes in this panel have not been saved.',
      confirmLabel: 'Leave without saving',
      danger: true
    }))) return;
    forceClose();
  };

  closeBtn.addEventListener('click', tryClose);
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); tryClose(); });
  dialog.addEventListener('mousedown', (e) => { if (e.target === dialog) tryClose(); });

  document.body.append(dialog);
  document.documentElement.style.overflow = 'hidden'; // stop the page scrolling behind the panel
  dialog.showModal();
  const first = panelBody.querySelector('input, textarea, select, [contenteditable="true"]');
  if (first && window.matchMedia('(min-width: 768px)').matches) first.focus();

  const api = {
    dialog,
    body: panelBody,
    close: tryClose,
    forceClose,
    setBusy(busy) {
      dialog.querySelectorAll('.owner-panel__foot button').forEach((b) => { b.disabled = busy; });
    },
    showErrors(message, list = []) {
      alertBox.replaceChildren(h('strong', {}, message), list.length ? h('ul', {}, list.map((m) => h('li', {}, m))) : null);
      alertBox.hidden = false;
      panelBody.scrollTop = 0;
    },
    clearErrors() {
      alertBox.hidden = true;
      dialog.querySelectorAll('.owner-field.has-error').forEach((f) => f.classList.remove('has-error'));
      dialog.querySelectorAll('.owner-error').forEach((e) => e.remove());
    }
  };
  current = api;
  return api;
}

export function button(label, { variant = 'ghost', onClick, small = false, type = 'button' } = {}) {
  const b = h('button', { type, class: `owner-btn owner-btn--${variant}${small ? ' owner-btn--small' : ''}` }, label);
  if (onClick) b.addEventListener('click', onClick);
  return b;
}

export const spacer = () => h('span', { class: 'owner-spacer' });
