/* =========================================================
   Simple form fields for the editing panel.
   Each returns { el, get(), set(v), setError(msg) }.
   ========================================================= */
import { h } from '../render.js';

let uid = 0;
const nextId = () => 'owner-f-' + (++uid);

function wrap({ id, label, hint, control, counter }) {
  const field = h('div', { class: 'owner-field' },
    h('label', { class: 'owner-label', for: id }, label, counter || null),
    control,
    hint ? h('p', { class: 'owner-hint' }, hint) : null
  );
  return field;
}

function withError(field) {
  return (message) => {
    field.querySelectorAll('.owner-error').forEach((e) => e.remove());
    field.classList.toggle('has-error', Boolean(message));
    if (message) field.append(h('p', { class: 'owner-error' }, message));
  };
}

/** Single-line or multi-line text, with an optional character counter. */
export function textField({ label, value = '', max, hint, multiline = false, rows = 4, placeholder = '', type = 'text', onInput } = {}) {
  const id = nextId();
  const control = multiline
    ? h('textarea', { id, class: 'owner-textarea', rows: String(rows), maxlength: max ? String(max) : null, placeholder })
    : h('input', { id, type, class: 'owner-input', maxlength: max ? String(max) : null, placeholder, autocomplete: 'off' });
  control.value = value || '';
  const counter = max ? h('span', { class: 'owner-counter' }) : null;
  const update = () => { if (counter) counter.textContent = control.value.length + ' / ' + max; };
  control.addEventListener('input', () => { update(); if (onInput) onInput(control.value); });
  update();
  const el = wrap({ id, label, hint, control, counter });
  return {
    el,
    input: control,
    get: () => control.value.trim(),
    set: (v) => { control.value = v || ''; update(); },
    setError: withError(el)
  };
}

export function selectField({ label, value = '', options = [], hint, empty = null } = {}) {
  const id = nextId();
  const control = h('select', { id, class: 'owner-select' },
    empty !== null ? h('option', { value: '' }, empty) : null,
    options.map((o) => h('option', { value: o.value }, o.label))
  );
  control.value = value == null ? '' : String(value);
  const el = wrap({ id, label, hint, control });
  return { el, input: control, get: () => control.value, set: (v) => { control.value = v; }, setError: withError(el) };
}

export function checkField({ label, value = false, hint } = {}) {
  const id = nextId();
  const control = h('input', { id, type: 'checkbox' });
  control.checked = Boolean(value);
  const el = h('div', { class: 'owner-field' },
    h('label', { class: 'owner-check', for: id }, control, label),
    hint ? h('p', { class: 'owner-hint' }, hint) : null);
  return { el, input: control, get: () => control.checked, set: (v) => { control.checked = Boolean(v); }, setError: withError(el) };
}

export function dateField({ label, value = '', hint } = {}) {
  return textField({ label, value, hint, type: 'date' });
}

export function numberField({ label, value = '', hint, min, max } = {}) {
  const f = textField({ label, value: value == null ? '' : String(value), hint, type: 'number' });
  if (min !== undefined) f.input.min = String(min);
  if (max !== undefined) f.input.max = String(max);
  f.input.inputMode = 'numeric';
  return f;
}

/** Turn a title into a web address name: "On Rereading *Middlemarch*!" -> "on-rereading-middlemarch" */
export function slugify(text) {
  return String(text || '')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[*'’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90)
    .replace(/-+$/g, '');
}

export function fieldset(title, ...children) {
  return h('div', { class: 'owner-fieldset' }, h('p', { class: 'owner-fieldset__title' }, title), children);
}

export function note(text) {
  return h('p', { class: 'owner-hint', style: 'margin-top:1rem' }, text);
}
