/* =========================================================
   CONTENT CHECKS — everything sent to /api is cleaned here
   before it can reach Sanity. Only known fields survive;
   anything unexpected is dropped. Lengths, formats, links
   and photos are all checked.
   ========================================================= */
import { randomUUID } from 'node:crypto';

export class ValidationError extends Error {
  constructor(errors) {
    super(errors.join(' '));
    this.errors = errors;
  }
}

/* ---------- small field checkers ---------- */

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const clean = (v) => (typeof v === 'string' ? v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim() : v);

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/;
const ASSET_RE = /^image-[a-f0-9]{20,64}-\d{1,5}x\d{1,5}-(jpg|jpeg|png|webp|gif)$/;
const KEY_RE = /^[A-Za-z0-9_-]{1,40}$/;

export const newId = () => randomUUID();
const newKey = () => randomUUID().replace(/-/g, '').slice(0, 12);
const keyOf = (v) => (typeof v === 'string' && KEY_RE.test(v) ? v : newKey());

export function isValidId(id) {
  return typeof id === 'string' && ID_RE.test(id);
}

function text(errors, label, value, { max, required = false } = {}) {
  const v = clean(value);
  if (v === undefined || v === null || v === '') {
    if (required) errors.push(`${label} is required.`);
    return undefined;
  }
  if (typeof v !== 'string') { errors.push(`${label} must be text.`); return undefined; }
  if (max && v.length > max) errors.push(`${label} must be ${max} characters or fewer (it is ${v.length}).`);
  return v;
}

function date(errors, label, value, { required = false } = {}) {
  const v = clean(value);
  if (!v) { if (required) errors.push(`${label} is required.`); return undefined; }
  if (typeof v !== 'string' || !DATE_RE.test(v) || Number.isNaN(Date.parse(v + 'T00:00:00Z'))) {
    errors.push(`${label} must be a valid date.`);
    return undefined;
  }
  return v;
}

function int(errors, label, value, { min, max } = {}) {
  if (value === undefined || value === null || value === '') return undefined;
  const n = Number(value);
  if (!Number.isFinite(n) || !Number.isInteger(n)) { errors.push(`${label} must be a whole number.`); return undefined; }
  if ((min !== undefined && n < min) || (max !== undefined && n > max)) {
    errors.push(`${label} must be between ${min} and ${max}.`);
    return undefined;
  }
  return n;
}

function safeHref(errors, value) {
  const v = clean(value);
  if (!v) return undefined;
  try {
    const url = new URL(v);
    if (['http:', 'https:', 'mailto:'].includes(url.protocol)) return url.href;
  } catch { /* fall through */ }
  errors.push(`"${String(v).slice(0, 60)}" is not a valid web or email link.`);
  return undefined;
}

function url(errors, label, value, { protocols = ['https:'] } = {}) {
  const v = clean(value);
  if (!v) return undefined;
  try {
    const u = new URL(v);
    if (protocols.includes(u.protocol)) return u.href;
  } catch { /* fall through */ }
  errors.push(`${label} must be a full web address starting with https://`);
  return undefined;
}

function email(errors, label, value) {
  const v = clean(value);
  if (!v) return undefined;
  if (typeof v !== 'string' || v.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
    errors.push(`${label} is not a valid email address.`);
    return undefined;
  }
  return v;
}

function ref(errors, label, value, { weak = false } = {}) {
  const id = isObj(value) ? value._ref : value;
  if (!id) return undefined;
  if (!isValidId(id)) { errors.push(`${label} is not valid.`); return undefined; }
  return weak ? { _type: 'reference', _ref: id, _weak: true } : { _type: 'reference', _ref: id };
}

/** A photograph: { asset, alt, caption, hotspot }  (asset = Sanity image ID from /api/upload-image) */
function photo(errors, label, value, { requireAlt = true, inArray = false } = {}) {
  if (!value) return undefined;
  if (!isObj(value)) { errors.push(`${label} is not valid.`); return undefined; }
  const assetId = isObj(value.asset) ? value.asset._ref : value.asset;
  if (!assetId || !ASSET_RE.test(assetId)) { errors.push(`${label}: please upload the photo again.`); return undefined; }
  const out = {
    _type: 'photo',
    asset: { _type: 'reference', _ref: assetId },
    alt: text(errors, `${label} description`, value.alt, { max: 200, required: requireAlt }),
    caption: text(errors, `${label} caption`, value.caption, { max: 200 })
  };
  if (isObj(value.hotspot)) {
    const x = Number(value.hotspot.x), y = Number(value.hotspot.y);
    if (x >= 0 && x <= 1 && y >= 0 && y <= 1) {
      out.hotspot = { _type: 'sanity.imageHotspot', x, y, width: 0.3, height: 0.3 };
    }
  }
  if (inArray) out._key = keyOf(value._key);
  return strip(out);
}

function strip(obj) {
  Object.keys(obj).forEach((k) => obj[k] === undefined && delete obj[k]);
  return obj;
}

/* ---------- Portable Text (the writing editor's content) ---------- */

/**
 * full:   paragraphs, headings, quotes, bullet lists, photos, galleries, poems
 * simple: paragraphs only (with italic/bold/links)
 */
function portableText(errors, label, value, { mode = 'full', max = 600 } = {}) {
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value)) { errors.push(`${label} is not valid.`); return undefined; }
  if (value.length > max) { errors.push(`${label} is too long (${value.length} parts; at most ${max}).`); return undefined; }
  const styles = mode === 'full' ? ['normal', 'h2', 'blockquote'] : ['normal'];
  const out = [];

  for (const item of value) {
    if (!isObj(item)) continue;
    if (item._type === 'block') {
      const markDefs = [];
      const linkKeys = new Set();
      for (const def of Array.isArray(item.markDefs) ? item.markDefs : []) {
        if (!isObj(def) || def._type !== 'link') continue;
        const href = safeHref(errors, def.href);
        if (!href) continue;
        const key = keyOf(def._key);
        linkKeys.add(key);
        markDefs.push({ _type: 'link', _key: key, href });
      }
      const children = [];
      for (const span of Array.isArray(item.children) ? item.children : []) {
        if (!isObj(span) || typeof span.text !== 'string') continue;
        const marks = (Array.isArray(span.marks) ? span.marks : [])
          .filter((m) => m === 'em' || m === 'strong' || linkKeys.has(m));
        children.push({ _type: 'span', _key: keyOf(span._key), text: span.text.replace(/\r\n?/g, '\n').slice(0, 20000), marks });
      }
      if (!children.length) children.push({ _type: 'span', _key: newKey(), text: '', marks: [] });
      const block = {
        _type: 'block',
        _key: keyOf(item._key),
        style: styles.includes(item.style) ? item.style : 'normal',
        markDefs,
        children
      };
      if (mode === 'full' && item.listItem === 'bullet') { block.listItem = 'bullet'; block.level = 1; }
      out.push(block);
    } else if (mode === 'full' && item._type === 'photo') {
      const p = photo(errors, 'A photo in the writing', item, { inArray: true });
      if (p) out.push(p);
    } else if (mode === 'full' && item._type === 'gallery') {
      const images = (Array.isArray(item.images) ? item.images : [])
        .map((img) => photo(errors, 'A side-by-side photo', img, { inArray: true }))
        .filter(Boolean);
      if (images.length < 2 || images.length > 3) errors.push('Photos side by side need 2 or 3 photos.');
      else out.push({ _type: 'gallery', _key: keyOf(item._key), images });
    } else if (mode === 'full' && item._type === 'poem') {
      const t = typeof item.text === 'string' ? item.text.replace(/\r\n?/g, '\n').replace(/\s+$/, '') : '';
      if (t.length > 20000) errors.push('A poem is too long.');
      else if (t.trim()) out.push({ _type: 'poem', _key: keyOf(item._key), text: t });
    }
  }
  return out;
}

/* ---------- Documents ---------- */

/** A writing. Drafts may be incomplete; publishing needs every required field. */
export function cleanPost(data, { forPublish = false } = {}) {
  const e = [];
  const req = forPublish;
  const doc = strip({
    _type: 'post',
    title: text(e, 'Title', data.title, { max: 140, required: true }),
    slug: undefined,
    publishedAt: date(e, 'Publication date', data.publishedAt, { required: req }),
    category: ref(e, 'Category', data.category),
    excerpt: text(e, 'Short excerpt', data.excerpt, { max: 320, required: req }),
    coverImage: photo(e, 'Featured photograph', data.coverImage),
    body: portableText(e, 'The writing', data.body, { mode: 'full' }),
    featured: Boolean(data.featured),
    relatedBook: ref(e, 'Related book', data.relatedBook, { weak: true })
  });
  const slug = clean(isObj(data.slug) ? data.slug.current : data.slug);
  if (slug) {
    if (!SLUG_RE.test(slug) || slug.length > 96) e.push('Web address name may only use small letters, numbers and dashes (e.g. my-first-post).');
    else doc.slug = { _type: 'slug', current: slug };
  } else if (req) e.push('Web address name is required.');
  if (req && !doc.category) e.push('Please choose a category.');
  if (e.length) throw new ValidationError(e);
  return doc;
}

export function cleanBook(data) {
  const e = [];
  const status = ['reading', 'read', 'want'].includes(data.status) ? data.status : null;
  if (!status) e.push('Please choose a shelf.');
  const doc = strip({
    _type: 'book',
    title: text(e, 'Title', data.title, { max: 160, required: true }),
    author: text(e, 'Author', data.author, { max: 120, required: true }),
    status: status || undefined,
    cover: photo(e, 'Book photograph', data.cover),
    progressNote: text(e, 'Progress note', data.progressNote, { max: 60 }),
    description: text(e, 'Short description', data.description, { max: 400 }),
    review: portableText(e, 'Review', data.review, { mode: 'simple', max: 200 }),
    thoughts: text(e, 'Personal thoughts', data.thoughts, { max: 2000 }),
    rating: int(e, 'Rating', data.rating, { min: 1, max: 5 }),
    startedAt: date(e, 'Started reading', data.startedAt),
    finishedAt: date(e, 'Finished reading', data.finishedAt),
    relatedPost: ref(e, 'Related writing', data.relatedPost, { weak: true }),
    order: int(e, 'Display order', data.order, { min: -9999, max: 9999 })
  });
  if (e.length) throw new ValidationError(e);
  return doc;
}

export function cleanCategory(data) {
  const e = [];
  const doc = strip({
    _type: 'category',
    title: text(e, 'Name', data.title, { max: 40, required: true }),
    description: text(e, 'Description', data.description, { max: 120 }),
    order: int(e, 'Display order', data.order, { min: -9999, max: 9999 })
  });
  const slug = clean(isObj(data.slug) ? data.slug.current : data.slug);
  if (!slug) e.push('Web address name is required.');
  else if (!SLUG_RE.test(slug) || slug.length > 60) e.push('Web address name may only use small letters, numbers and dashes.');
  else doc.slug = { _type: 'slug', current: slug };
  if (e.length) throw new ValidationError(e);
  return doc;
}

/* ---------- Single pages (Homepage, About, Site settings) ----------
   Each section is saved on its own. A spec lists the allowed fields. */

const S = (max) => ({ kind: 'text', max });
const PHOTO = { kind: 'photo' };
const SPECS = {
  homePage: {
    hero: { eyebrow: S(80), heading: S(120), intro: S(400), primaryLabel: S(40), secondaryLabel: S(40), photo: PHOTO },
    featuredLabel: S(60),
    recent: { eyebrow: S(60), heading: S(80), linkLabel: S(40) },
    photos: { eyebrow: S(60), heading: S(80), description: S(300), items: { kind: 'photos', max: 5 } },
    quote: { text: S(400), cite: S(120) },
    categories: { eyebrow: S(60), heading: S(80) },
    about: { eyebrow: S(80), statement: S(400), linkLabel: S(40), photo: PHOTO }
  },
  aboutPage: {
    intro: { eyebrow: S(60), heading: S(100), statement: S(400), bio: { kind: 'simpleText' }, primaryLabel: S(40), photo: PHOTO },
    why: { eyebrow: S(60), heading: S(120), text: S(800) },
    find: { eyebrow: S(60), heading: S(80) },
    hello: { heading: S(60), text: S(400), emailLabel: S(40) }
  },
  siteSettings: {
    email: { kind: 'email' },
    instagram: { kind: 'url' },
    goodreads: { kind: 'url' },
    signature: S(60),
    footerText: S(300),
    copyrightText: S(120),
    footerNote: S(120),
    menuQuote: { text: S(300), cite: S(120) },
    writings: { eyebrow: S(60), heading: S(80), intro: S(400) },
    bookshelf: { eyebrow: S(60), heading: S(80), intro: S(400) }
  }
};
export const SINGLETONS = Object.keys(SPECS);

function cleanValue(e, label, spec, value) {
  if (spec.kind === 'text') return text(e, label, value, { max: spec.max });
  if (spec.kind === 'photo') return photo(e, label, value);
  if (spec.kind === 'photos') {
    if (!Array.isArray(value)) return [];
    if (value.length > spec.max) e.push(`${label}: at most ${spec.max} photos.`);
    return value.slice(0, spec.max).map((p) => photo(e, label, p, { inArray: true })).filter(Boolean);
  }
  if (spec.kind === 'simpleText') return portableText(e, label, value, { mode: 'simple', max: 200 });
  if (spec.kind === 'email') return email(e, 'Email address', value);
  if (spec.kind === 'url') return url(e, label, value);
  return undefined;
}

/** Returns { set: {...}, unset: [...] } for the sections sent. */
export function cleanSingleton(type, sections) {
  const spec = SPECS[type];
  if (!spec || !isObj(sections)) throw new ValidationError(['Unknown page.']);
  const e = [];
  const set = {};
  const unset = [];
  for (const [key, value] of Object.entries(sections)) {
    const fieldSpec = spec[key];
    if (!fieldSpec) continue; // ignore anything not in the spec
    if (fieldSpec.kind) {
      const v = cleanValue(e, key, fieldSpec, value);
      if (v === undefined || v === '' || (Array.isArray(v) && !v.length && fieldSpec.kind !== 'photos')) unset.push(key);
      else set[key] = v;
    } else {
      const obj = {};
      for (const [sub, subSpec] of Object.entries(fieldSpec)) {
        const v = cleanValue(e, `${key} ${sub}`, subSpec, isObj(value) ? value[sub] : undefined);
        if (v !== undefined && !(Array.isArray(v) && !v.length && subSpec.kind !== 'photos')) obj[sub] = v;
      }
      if (Object.keys(obj).length) set[key] = obj;
      else unset.push(key);
    }
  }
  if (e.length) throw new ValidationError(e);
  return { set, unset };
}
