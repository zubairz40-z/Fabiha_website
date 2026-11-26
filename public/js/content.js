/* =========================================================
   content.js — the ONE place pages get their content from.

   Visitors: reads PUBLISHED content from Sanity's public CDN
   (drafts are never visible). If Sanity has no posts/books yet,
   the sample content is shown (showSamplesWhenEmpty).

   Owner (Edit Mode): reads skip the cache so her changes show
   immediately, and drafts are fetched through the secure /api.
   ========================================================= */
import { sanityConfig as cfg } from './sanity-config.js';
import { posts as samplePosts, categories as sampleCategories } from './data/sample-posts.js';
import { books as sampleBooks } from './data/sample-books.js';

/** True when the owner-mode hint cookie is present. It only changes how content is
 *  READ (fresh instead of cached). It grants nothing: every change is checked on the server. */
export function ownerHint() {
  return /(?:^|;\s*)fn_owner=1/.test(document.cookie);
}

/* ---------- Talking to Sanity (public, read-only) ---------- */

async function sanityQuery(query, params = {}) {
  const useCdn = cfg.useCdn && !ownerHint();
  const host = useCdn ? 'apicdn.sanity.io' : 'api.sanity.io';
  const url = new URL(`https://${cfg.projectId}.${host}/v${cfg.apiVersion}/data/query/${cfg.dataset}`);
  url.searchParams.set('query', query);
  url.searchParams.set('perspective', 'published');
  for (const [key, value] of Object.entries(params)) url.searchParams.set('$' + key, JSON.stringify(value));

  const response = await fetch(url);
  if (!response.ok) throw new Error('Sanity request failed (' + response.status + ')');
  const data = await response.json();
  return data.result;
}

// Fields every photo needs: link, size, alt text, caption, focus point
export const PHOTO = `{ alt, caption, hotspot, "asset": asset._ref, "url": asset->url, "size": asset->metadata.dimensions }`;

const POST_SUMMARY = `{
  "id": _id,
  "slug": slug.current,
  title,
  "date": publishedAt,
  "category": category->slug.current,
  featured,
  excerpt,
  "cover": coverImage${PHOTO}
}`;

export const POST_BODY = `body[]{
    ...,
    _type == "photo" => ${PHOTO},
    _type == "gallery" => { ..., images[]${PHOTO} }
  }`;

const POSTS_QUERY = `*[_type == "post" && defined(slug.current) && defined(publishedAt)]
  | order(publishedAt desc, _createdAt desc) ${POST_SUMMARY}`;

const POST_QUERY = `*[_type == "post" && slug.current == $slug][0]{ ...${POST_SUMMARY}, ${POST_BODY} }`;

const CATEGORIES_QUERY = `*[_type == "category" && defined(slug.current)]
  | order(coalesce(order, 999) asc, title asc){ "id": _id, "slug": slug.current, title, description, order }`;

const BOOKS_QUERY = `*[_type == "book"] | order(coalesce(order, 999) asc, _createdAt desc){
  "id": _id, title, author, status, progressNote, description, review, thoughts, rating,
  startedAt, finishedAt, order, "cover": cover${PHOTO},
  "relatedPost": relatedPost->{ "slug": slug.current, title }
}`;

const HOME_QUERY = `*[_id == "homePage"][0]{
  ...,
  hero{ ..., "photo": photo${PHOTO} },
  photos{ ..., "items": items[]${PHOTO} },
  about{ ..., "photo": photo${PHOTO} }
}`;

const ABOUT_QUERY = `*[_id == "aboutPage"][0]{ ..., intro{ ..., "photo": photo${PHOTO} } }`;

const SITE_QUERY = `*[_id == "siteSettings"][0]`;

/* ---------- Converting Sanity data into the page shape ---------- */

/** Sanity image -> { src, srcset, alt, caption, width, height, position } */
export function mapPhoto(photo) {
  if (!photo || !photo.url) return null;
  const width = photo.size && photo.size.width;
  const height = photo.size && photo.size.height;
  const sized = (w) => `${photo.url}?w=${w}&fit=max&auto=format&q=80`;
  const widths = [480, 800, 1200, 1600, 2200].filter((w) => !width || w <= width * 1.2);
  return {
    src: sized(1600),
    srcset: widths.map((w) => `${sized(w)} ${w}w`).join(', '),
    alt: photo.alt || '',
    caption: photo.caption || '',
    width,
    height,
    // The "hotspot" she picks keeps the important part of the photo in view when cropped
    position: photo.hotspot ? `${Math.round(photo.hotspot.x * 100)}% ${Math.round(photo.hotspot.y * 100)}%` : null
  };
}

/** Portable Text spans -> [{ text, marks: ['em'|'strong'], href }] */
function mapSpans(block) {
  const links = {};
  (block.markDefs || []).forEach((def) => { if (def._type === 'link') links[def._key] = def.href; });
  return (block.children || []).map((span) => {
    const marks = span.marks || [];
    const linkKey = marks.find((m) => links[m]);
    return {
      text: span.text || '',
      marks: marks.filter((m) => m === 'em' || m === 'strong'),
      href: linkKey ? links[linkKey] : null
    };
  });
}

/** Sanity body (Portable Text) -> the block list the pages understand */
export function mapBody(body) {
  const blocks = [];
  (body || []).forEach((item) => {
    if (item._type === 'block') {
      const spans = mapSpans(item);
      if (item.listItem) {
        const last = blocks[blocks.length - 1];
        if (last && last.type === 'list') last.items.push(spans);
        else blocks.push({ type: 'list', items: [spans] });
      } else if (item.style === 'h2') blocks.push({ type: 'h2', spans });
      else if (item.style === 'blockquote') blocks.push({ type: 'quote', spans });
      else blocks.push({ type: 'p', spans });
    } else if (item._type === 'photo') {
      const image = mapPhoto(item);
      if (image) blocks.push({ type: 'image', image });
    } else if (item._type === 'gallery') {
      const images = (item.images || []).map(mapPhoto).filter(Boolean);
      if (images.length) blocks.push({ type: 'gallery', images });
    } else if (item._type === 'poem' && item.text) {
      const stanzas = item.text.trim().split(/\n\s*\n/).map((s) => s.split('\n'));
      blocks.push({ type: 'poem', stanzas });
    }
  });
  return blocks;
}

/* Until she adds a cover photo, a post gets one of the soft book illustrations.
   The same post always gets the same illustration. */
const PLACEHOLDER_COVERS = [
  { src: '/images/placeholders/reading-desk.svg', width: 1200, height: 800 },
  { src: '/images/placeholders/bookshelf.svg', width: 1200, height: 800 },
  { src: '/images/placeholders/open-book.svg', width: 800, height: 800 },
  { src: '/images/placeholders/coffee-journal.svg', width: 800, height: 1000, position: '50% 60%' },
  { src: '/images/placeholders/flowers.svg', width: 800, height: 1000, position: '50% 40%' },
  { src: '/images/placeholders/hero-books.svg', width: 800, height: 1000, position: '50% 55%' }
];
function placeholderCover(slug) {
  const n = [...String(slug)].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return { ...PLACEHOLDER_COVERS[n % PLACEHOLDER_COVERS.length], alt: '' };
}

export function mapPost(doc) {
  return {
    id: doc.id || doc._id || null,
    slug: doc.slug,
    title: doc.title || 'Untitled',
    date: doc.date || new Date().toISOString().slice(0, 10),
    category: doc.category || '',
    featured: Boolean(doc.featured),
    excerpt: doc.excerpt || '',
    cover: mapPhoto(doc.cover) || placeholderCover(doc.slug),
    body: doc.body ? mapBody(doc.body) : undefined
  };
}

function mapBook(doc) {
  return {
    id: doc.id,
    title: doc.title || 'Untitled',
    author: doc.author || '',
    status: ['reading', 'read', 'want'].includes(doc.status) ? doc.status : 'want',
    cover: mapPhoto(doc.cover), // no placeholder: books without a photo get a typeset cover
    progressNote: doc.progressNote || '',
    description: doc.description || '',
    review: doc.review ? mapBody(doc.review) : [],
    thoughts: doc.thoughts || '',
    rating: doc.rating || null,
    startedAt: doc.startedAt || null,
    finishedAt: doc.finishedAt || null,
    order: doc.order ?? null,
    relatedPost: doc.relatedPost && doc.relatedPost.slug ? doc.relatedPost : null,
    sample: Boolean(doc.sample)
  };
}

/* ---------- Public functions used by the pages ---------- */

const newestFirst = (a, b) => b.date.localeCompare(a.date);
const cache = {};
const once = (key, load) => (cache[key] = cache[key] || load());
let usingSamples = false;

/** All published posts, newest first (loaded once per page). */
export function getPosts() {
  return once('posts', () => sanityQuery(POSTS_QUERY)
    .then((docs) => (docs || []).map(mapPost))
    .catch((error) => {
      console.warn('Could not reach Sanity:', error.message);
      return [];
    })
    .then((posts) => {
      if (!posts.length && cfg.showSamplesWhenEmpty) {
        usingSamples = true;
        return [...samplePosts].sort(newestFirst);
      }
      return posts;
    }));
}

/** True when the pages are showing sample posts (Sanity has none yet). */
export async function isUsingSamplePosts() {
  await getPosts();
  return usingSamples;
}

/** One full post plus its older/newer neighbours (for previous/next links). */
export async function getPostBySlug(slug) {
  const all = await getPosts();
  const index = all.findIndex((p) => p.slug === slug);
  if (index === -1) return { post: null, newer: null, older: null };

  let post = all[index];
  if (!usingSamples) {
    const full = await sanityQuery(POST_QUERY, { slug });
    if (full) post = mapPost(full);
  }
  return { post, newer: all[index - 1] || null, older: all[index + 1] || null };
}

/** All categories, in display order. */
export function getCategories() {
  return once('categories', async () => {
    try {
      const categories = await sanityQuery(CATEGORIES_QUERY);
      if (categories && categories.length) return categories;
    } catch (error) {
      console.warn('Could not load categories from Sanity:', error.message);
    }
    return sampleCategories;
  });
}

/** Featured post (or the newest one) + the next most recent posts, for the homepage. */
export async function getHomepagePosts(recentCount = 3) {
  const all = await getPosts();
  const featured = all.find((p) => p.featured) || all[0] || null;
  const recent = all.filter((p) => p !== featured).slice(0, recentCount);
  return { featured, recent };
}

/** All books (samples while Sanity has none). */
export function getBooks() {
  return once('books', () => sanityQuery(BOOKS_QUERY)
    .then((docs) => (docs || []).map(mapBook))
    .catch((error) => {
      console.warn('Could not load books from Sanity:', error.message);
      return [];
    })
    .then((books) => {
      if (!books.length && cfg.showSamplesWhenEmpty) return sampleBooks.map((b) => mapBook({ ...b, sample: true }));
      return books;
    }));
}

/** The book(s) marked "Currently reading", in display order. */
export async function getCurrentlyReading() {
  return (await getBooks()).filter((b) => b.status === 'reading');
}

const singleton = (key, query) => once(key, () => sanityQuery(query).catch((error) => {
  console.warn('Could not load ' + key + ' from Sanity:', error.message);
  return null;
}));

/** Editable page text. Each returns null when nothing has been saved yet (the page keeps its built-in text). */
export const getHomePage = () => singleton('homePage', HOME_QUERY);
export const getAboutPage = () => singleton('aboutPage', ABOUT_QUERY);
export const getSiteSettings = () => singleton('siteSettings', SITE_QUERY);

/* ---------- Small helpers shared by the pages ---------- */

// "2026-11-18" -> a Date at local midnight (avoids time-zone shifts)
export function parseDate(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatDate(iso, style = 'long') {
  const options = style === 'short'
    ? { day: 'numeric', month: 'short', year: 'numeric' }
    : style === 'month'
      ? { month: 'long', year: 'numeric' }
      : { day: 'numeric', month: 'long', year: 'numeric' };
  return new Intl.DateTimeFormat('en-GB', options).format(parseDate(iso));
}

export function formatMonth(iso) {
  return formatDate(iso, 'month');
}

export function postUrl(post) {
  return '/writings/' + encodeURIComponent(post.slug) + '/';
}

export function categoryUrl(slug) {
  return '/writings/?category=' + encodeURIComponent(slug);
}

/** Plain words of a block (works for sample text, spans, lists and poems). */
function blockWords(block) {
  if (block.text) return block.text;
  if (block.spans) return block.spans.map((s) => s.text).join('');
  if (block.items) return block.items.map((spans) => spans.map((s) => s.text).join('')).join(' ');
  if (block.stanzas) return block.stanzas.flat().join(' ');
  return '';
}

/** Rough reading time in minutes (about 200 words a minute). */
export function readingMinutes(post) {
  const words = (post.body || [])
    .map(blockWords)
    .join(' ')
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

/** Plain-text version of a title (removes the *italic* markers). */
export function plainText(text) {
  return String(text || '').replace(/\*/g, '');
}
