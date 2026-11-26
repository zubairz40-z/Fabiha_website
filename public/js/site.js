/* =========================================================
   site.js — runs on every page.

   Fills the editable words and photos from Sanity:
     data-bind="page:hero.heading"        text from this page's document
     data-bind="site:footerText"          text from Site settings
     data-format="rich|text|blocks"       how to show it (rich = *italics*)
     data-bind-photo="page:hero.photo"    a photo frame
     data-bind-gallery="page:photos.items" a set of photo frames
     data-site-link="instagram|email|goodreads"
   If nothing has been saved yet, the words already written in the
   HTML stay exactly as they are.
   ========================================================= */
import { getHomePage, getAboutPage, getSiteSettings, getCategories, getCurrentlyReading, categoryUrl, mapPhoto, mapBody } from './content.js';
import { h, richText, spansText, mediaFrame, roman, categorySpans } from './render.js';

const page = document.body.dataset.page || '';
const pageLoaders = { home: getHomePage, about: getAboutPage };

/** Read "hero.heading" from an object. */
function pick(obj, path) {
  return path.split('.').reduce((value, key) => (value == null ? undefined : value[key]), obj);
}

function hasValue(value) {
  if (Array.isArray(value)) return value.length > 0;
  return value !== undefined && value !== null && String(value).trim() !== '';
}

/* ---------- Text ---------- */

function applyText(el, value) {
  const format = el.dataset.format || 'text';
  if (format === 'rich') {
    el.replaceChildren(richText(value));
  } else if (format === 'blocks') {
    const cls = el.dataset.blockClass || '';
    const blocks = mapBody(value).filter((b) => b.spans);
    el.replaceChildren(...blocks.map((b) => h('p', { class: cls }, spansText(b.spans))));
  } else {
    el.textContent = value;
  }
}

/* ---------- Photos ---------- */

function applyPhoto(frame, photo) {
  const image = mapPhoto(photo);
  if (!image) return;
  const fresh = mediaFrame(image, { sizes: frame.dataset.sizes || '(min-width: 768px) 45vw, 100vw' });
  const img = fresh.querySelector('img');
  if (!img) return;
  // her chosen focus point replaces any built-in crop
  img.className = '';
  if (image.position) img.style.objectPosition = image.position;
  frame.querySelector('img')?.remove();
  frame.append(img);
}

function applyGallery(container, items) {
  const frames = container.querySelectorAll('.media');
  items.slice(0, frames.length).forEach((photo, i) => {
    applyPhoto(frames[i], photo);
    const caption = frames[i].closest('figure')?.querySelector('figcaption');
    if (caption) {
      caption.textContent = photo.caption || '';
      caption.hidden = !photo.caption;
    }
  });
}

function applyBindings(sources) {
  document.querySelectorAll('[data-bind]').forEach((el) => {
    const [source, path] = el.dataset.bind.split(':');
    const value = pick(sources[source], path);
    if (hasValue(value)) applyText(el, value);
  });
  document.querySelectorAll('[data-bind-photo]').forEach((frame) => {
    const [source, path] = frame.dataset.bindPhoto.split(':');
    const value = pick(sources[source], path);
    if (value && value.url) applyPhoto(frame, value);
  });
  document.querySelectorAll('[data-bind-gallery]').forEach((container) => {
    const [source, path] = container.dataset.bindGallery.split(':');
    const value = pick(sources[source], path);
    if (Array.isArray(value) && value.length) applyGallery(container, value.filter((p) => p && p.url));
  });
}

/* ---------- Links (footer, About page, mobile menu) ---------- */

function applyLinks(settings) {
  if (!settings) return;
  const links = {
    instagram: settings.instagram,
    goodreads: settings.goodreads,
    email: settings.email ? 'mailto:' + settings.email : null
  };
  document.querySelectorAll('[data-site-link]').forEach((a) => {
    const href = links[a.dataset.siteLink];
    if (href) {
      a.href = href;
      a.closest('[data-site-link-item]')?.removeAttribute('hidden');
    }
  });
}

/* ---------- Categories (any number, always tidy) ---------- */

function categoryTile(category, i, span) {
  return h('li', { class: span },
    h('a', { href: categoryUrl(category.slug), class: 'group flex h-full flex-col bg-cream p-7 transition-colors duration-300 hover:bg-ivory lg:p-9' },
      h('span', { class: 'font-display text-lg italic text-rose-ink' }, roman(i)),
      h('span', { class: 'mt-3 font-display text-2xl lg:text-[1.75rem]' }, category.title),
      category.description ? h('span', { class: 'mt-2 font-serif text-sm text-cocoa' }, category.description) : null,
      h('span', { class: 'mt-5 font-sans text-xs uppercase tracking-[0.18em] text-umber transition-colors group-hover:text-rose-deep' }, 'Explore →')
    )
  );
}

function categoryRow(category, i) {
  return h('li', {},
    h('a', { href: categoryUrl(category.slug), class: 'group flex items-baseline gap-5 py-5 sm:gap-8' },
      h('span', { class: 'w-8 shrink-0 font-display italic text-rose-ink' }, roman(i)),
      h('span', { class: 'flex-1' },
        h('span', { class: 'block font-display text-2xl transition-colors group-hover:text-rose-deep' }, category.title),
        category.description ? h('span', { class: 'mt-1 block font-serif text-sm text-cocoa' }, category.description) : null),
      h('span', { class: 'text-umber transition-transform group-hover:translate-x-1', 'aria-hidden': 'true' }, '→')
    )
  );
}

async function renderCategories() {
  const tiles = document.querySelector('[data-category-tiles]');
  const list = document.querySelector('[data-category-list]');
  if (!tiles && !list) return;
  const categories = await getCategories();
  if (!categories.length) return;
  if (tiles) {
    const spans = categorySpans(categories.length);
    tiles.replaceChildren(...categories.map((c, i) => categoryTile(c, i, spans[i])));
  }
  if (list) list.replaceChildren(...categories.map(categoryRow));
}

/* ---------- Homepage "Currently reading" card ---------- */

async function renderCurrentlyReading() {
  const card = document.querySelector('[data-currently-reading]');
  if (!card) return;
  const [book] = await getCurrentlyReading();
  if (!book) {
    card.hidden = true; // nothing on the go — the card quietly disappears
    return;
  }
  card.hidden = false;
  card.querySelector('[data-cr-title]').textContent = book.title;
  card.querySelector('[data-cr-meta]').textContent = [book.author, book.progressNote].filter(Boolean).join(' · ');
}

/* ---------- Start ---------- */

(async function start() {
  try {
    const [settings, pageDoc] = await Promise.all([
      getSiteSettings(),
      pageLoaders[page] ? pageLoaders[page]() : Promise.resolve(null)
    ]);
    applyBindings({ site: settings || {}, page: pageDoc || {} });
    applyLinks(settings);
  } catch (error) {
    console.warn('Could not apply saved page text:', error);
  }
  await Promise.all([renderCategories(), renderCurrentlyReading()]).catch((error) => console.warn(error));
  document.dispatchEvent(new CustomEvent('footnote:content-ready'));
})();
