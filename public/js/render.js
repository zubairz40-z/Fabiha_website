/* =========================================================
   render.js — small building blocks for pages built by JS.

   SAFETY: all text is inserted with textContent, never as raw
   HTML, so nothing typed into a post can break or attack the page.
   ========================================================= */
import { formatDate, postUrl } from './content.js';

/** Create an element:  h('p', { class: 'meta' }, 'Hello') */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') el.className = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

/** Text where *words* become italic — built safely, without innerHTML. */
export function richText(text) {
  const fragment = document.createDocumentFragment();
  String(text || '').split(/\*([^*]+)\*/).forEach((part, i) => {
    if (!part) return;
    fragment.append(i % 2 ? h('em', {}, part) : document.createTextNode(part));
  });
  return fragment;
}

/** Only allow normal web, email links — never "javascript:" or similar tricks. */
function safeHref(href) {
  try {
    const url = new URL(href, location.origin);
    return ['http:', 'https:', 'mailto:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

/** Text from Sanity: [{ text, marks: ['em','strong'], href }] -> safe elements. */
export function spansText(spans) {
  const fragment = document.createDocumentFragment();
  (spans || []).forEach((span) => {
    let node = document.createTextNode(span.text || '');
    if ((span.marks || []).includes('strong')) node = h('strong', {}, node);
    if ((span.marks || []).includes('em')) node = h('em', {}, node);
    const href = span.href && safeHref(span.href);
    if (href) {
      const external = !href.startsWith(location.origin) && !href.startsWith('mailto:');
      node = h('a', {
        href,
        class: 'underline decoration-rose underline-offset-4 hover:text-rose-deep',
        target: external ? '_blank' : null,
        rel: external ? 'noopener noreferrer' : null
      }, node);
    }
    fragment.append(node);
  });
  return fragment;
}

/** A block's text, whether it came from the sample file (text) or Sanity (spans). */
export function blockText(block) {
  return block.spans ? spansText(block.spans) : richText(block.text);
}

/**
 * A photo frame (see .media in styles.css).
 *   shape: 'landscape' | 'portrait' | 'square' | 'wide' | 'fill'
 *   fit:   true lets the frame follow the photo's own shape
 */
export function mediaFrame(image, { shape = 'landscape', fit = false, arch = false, eager = false, className = '', sizes = '100vw' } = {}) {
  const frame = h('div', {
    class: ['media', 'media--' + shape, arch && 'media--arch', className].filter(Boolean).join(' '),
    'data-fit': fit ? 'auto' : null
  });
  if (image && image.src) {
    const img = h('img', {
      src: image.src,
      // Several sizes (from Sanity): the browser picks the smallest that looks sharp
      srcset: image.srcset || null,
      sizes: image.srcset ? sizes : null,
      alt: image.alt || '',
      width: image.width || null,
      height: image.height || null,
      loading: eager ? 'eager' : 'lazy',
      decoding: 'async',
      fetchpriority: eager ? 'high' : null
    });
    if (image.position) img.style.objectPosition = image.position;
    frame.append(img);
    const tools = window.TheFootnote;
    if (tools) {
      if (fit) tools.fitFrame(frame, image.width, image.height);
      tools.watchImage(img);
    }
  }
  return frame;
}

/* ---------- Books ---------- */

const COVER_TINTS = ['book-cover--linen', 'book-cover--rose', 'book-cover--sage', 'book-cover--cream'];

/**
 * A book's cover: her photograph if she has added one, otherwise a plain
 * typeset "cloth cover" (title + author) — never a fake photo.
 */
export function bookCover(book, { sizes = '(min-width: 1024px) 18rem, 45vw', eager = false } = {}) {
  if (book.cover) return mediaFrame(book.cover, { shape: 'portrait', className: 'book-photo', sizes, eager });
  const n = [...String(book.title)].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return h('div', { class: 'book-cover ' + COVER_TINTS[n % COVER_TINTS.length], role: 'img', 'aria-label': `${book.title} by ${book.author}` },
    h('span', { class: 'book-cover__title' }, book.title),
    h('span', { class: 'book-cover__rule', 'aria-hidden': 'true' }),
    h('span', { class: 'book-cover__author' }, book.author)
  );
}

/** ★★★★☆ with a readable label. */
export function stars(rating) {
  if (!rating) return null;
  const full = Math.max(0, Math.min(5, Math.round(rating)));
  return h('span', { class: 'font-sans text-sm tracking-[0.2em] text-rose-deep', 'aria-label': `${full} out of 5` },
    '★'.repeat(full), h('span', { class: 'text-sand', 'aria-hidden': 'true' }, '★'.repeat(5 - full)));
}

/* ---------- Categories ---------- */

const ROMAN = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii', 'xiv', 'xv'];
export const roman = (i) => (ROMAN[i] || String(i + 1)) + '.';

/**
 * Column spans so the category tiles always fill complete rows — for ANY number of categories.
 * Desktop uses 6 columns: 3 per row (span 2), or 2 wider ones (span 3) where a row would be short.
 * Tablet uses 2 columns: with an odd number, the first tile is full width.
 */
export function categorySpans(count) {
  const lg = Array(count).fill('lg:col-span-2');
  if (count === 1) lg[0] = 'lg:col-span-6';
  else if (count === 2 || count === 4) lg.fill('lg:col-span-3');
  else if (count % 3 === 2) { lg[count - 1] = 'lg:col-span-3'; lg[count - 2] = 'lg:col-span-3'; }
  else if (count % 3 === 1) { for (let i = count - 4; i < count; i++) lg[i] = 'lg:col-span-3'; }
  return lg.map((cls, i) => (count % 2 === 1 && i === 0 ? 'sm:col-span-2 ' : '') + cls);
}

/** "Category · 18 Nov 2026" line. */
export function metaLine(post, categoryTitle, dateStyle = 'short') {
  return h('p', { class: 'meta' },
    h('span', { class: 'text-sage-deep' }, categoryTitle),
    ' · ',
    h('time', { datetime: post.date }, formatDate(post.date, dateStyle))
  );
}

/** Image wrapped in a link, hidden from screen readers (the title link already says where it goes). */
export function imageLink(post, frame, className = '') {
  return h('a', { href: postUrl(post), class: className, tabindex: '-1', 'aria-hidden': 'true' }, frame);
}

export function readMore(post, label = 'Read more') {
  return h('a', { href: postUrl(post), class: 'link-quiet mt-6' }, label + ' ', h('span', { 'aria-hidden': 'true' }, '→'));
}
