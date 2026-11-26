/* =========================================================
   Single writing — /writings/<slug>/
   ========================================================= */
import { getPostBySlug, getCategories, formatDate, readingMinutes, plainText, postUrl, categoryUrl, mapPost, ownerHint, getSiteSettings } from '../content.js';
import { h, richText, blockText, spansText, mediaFrame } from '../render.js';

const root = document.querySelector('[data-post-root]');

// "/writings/my-post/" -> "my-post"   (also accepts post.html?slug=my-post)
function currentSlug() {
  const parts = location.pathname.split('/').filter(Boolean);
  const fromPath = parts[0] === 'writings' && parts[1] && !parts[1].endsWith('.html') ? parts[1] : null;
  return decodeURIComponent(fromPath || new URLSearchParams(location.search).get('slug') || '');
}

/* ---------- Photographs inside the article ---------- */

// Portrait photos sit narrower and centred, square ones medium,
// landscape photos stretch wider than the text.
function layoutFor(img) {
  const ratio = img.width && img.height ? img.width / img.height : 1.5;
  if (ratio < 0.9) return { figure: 'figure-narrow', shape: 'portrait' };
  if (ratio <= 1.1) return { figure: 'figure-medium', shape: 'square' };
  return { figure: 'figure-wide', shape: 'landscape' };
}

function caption(img) {
  return img.caption ? h('figcaption', {}, img.caption) : null;
}

function singleImage(img) {
  const layout = layoutFor(img);
  return h('figure', { class: 'reveal ' + layout.figure },
    mediaFrame(img, { shape: layout.shape, fit: true, sizes: '(min-width: 1024px) 64rem, 100vw' }),
    caption(img)
  );
}

function gallery(images) {
  return h('figure', { class: 'reveal figure-wide' },
    h('div', { class: 'grid gap-3 sm:grid-cols-2 sm:gap-5' },
      images.map((img) => h('div', {},
        mediaFrame(img, { shape: 'portrait', sizes: '(min-width: 640px) 32rem, 100vw' }),
        img.caption ? h('p', { class: 'figure-note' }, img.caption) : null
      ))
    )
  );
}

function poem(stanzas) {
  return h('div', { class: 'poem' },
    stanzas.map((lines) => h('p', {}, lines.flatMap((line, i) => (i ? [h('br'), line] : [line]))))
  );
}

function block(b) {
  switch (b.type) {
    case 'p': return h('p', {}, blockText(b));
    case 'h2': return h('h2', {}, blockText(b));
    case 'quote': return h('blockquote', {}, h('p', {}, blockText(b)), b.cite ? h('cite', {}, b.cite) : null);
    case 'list': return h('ul', {}, b.items.map((spans) => h('li', {}, spansText(spans))));
    case 'image': return singleImage(b.image);
    case 'gallery': return gallery(b.images || []);
    case 'poem': return poem(b.stanzas || []);
    default: return null;
  }
}

/* ---------- Previous / next ---------- */

function neighbourLink(post, direction) {
  if (!post) return h('div', { class: 'hidden bg-ivory sm:block', 'aria-hidden': 'true' });
  const isOlder = direction === 'older';
  return h('a', {
    href: postUrl(post),
    class: 'group block bg-ivory p-6 transition-colors duration-300 hover:bg-cream sm:p-8 ' + (isOlder ? '' : 'sm:text-right')
  },
    h('span', { class: 'meta' }, isOlder ? '← Previous' : 'Next →'),
    h('span', { class: 'mt-2 block font-display text-2xl leading-snug transition-colors group-hover:text-rose-deep' }, richText(post.title))
  );
}

/* ---------- Page ---------- */

function renderPost({ post, older, newer }, categories) {
  const category = categories.find((c) => c.slug === post.category) || { title: '', slug: '' };
  const minutes = readingMinutes(post);

  document.title = plainText(post.title) + ' — The Footnote';
  const desc = document.querySelector('meta[name="description"]');
  if (desc) desc.setAttribute('content', post.excerpt);

  const article = h('article', { 'data-edit': post.id ? 'post:' + post.id : null, class: 'pb-20 lg:pb-28' },
    // Header
    h('header', { class: 'container-page pt-8 md:pt-12 lg:pt-16' },
      h('a', { href: '/writings/', class: 'link-quiet' }, h('span', { 'aria-hidden': 'true' }, '←'), ' All writings'),
      h('div', { class: 'mx-auto mt-10 max-w-3xl text-center md:mt-14' },
        h('a', { href: categoryUrl(category.slug), class: 'chip transition-colors hover:bg-sage hover:text-ivory' }, category.title),
        h('h1', { class: 'mt-6 text-[clamp(2.3rem,1.5rem+3.4vw,4.4rem)] leading-[1.06]' }, richText(post.title)),
        h('p', { class: 'mx-auto mt-6 max-w-2xl font-serif text-lede italic text-cocoa' }, post.excerpt),
        h('p', { class: 'meta mt-6' },
          h('time', { datetime: post.date }, formatDate(post.date)),
          ' · ', minutes + ' min read')
      )
    ),
    // Cover photograph
    post.cover ? h('div', { class: 'container-page mt-12 max-w-6xl lg:mt-16' },
      mediaFrame(post.cover, { shape: 'landscape', eager: true, className: 'md:aspect-[16/9]', sizes: '(min-width: 1152px) 72rem, 100vw' })
    ) : null,
    // Body
    h('div', { class: 'prose-journal container-page mt-12 lg:mt-16' }, (post.body || []).map(block)),
    // Sign-off
    h('div', { class: 'container-page mt-16 max-w-[42rem] text-center' },
      h('p', { class: 'ornament text-xs' }, '✦'),
      h('p', { class: 'mt-6 font-display text-3xl italic text-rose-deep' }, '— ', h('span', { 'data-signature': '' }, 'Fabiha'))
    ),
    // Previous / next
    h('nav', { 'aria-label': 'More writings', class: 'container-page mt-16 max-w-5xl lg:mt-20' },
      h('div', { class: 'grid gap-px overflow-hidden rounded-sm border border-line bg-line sm:grid-cols-2' },
        neighbourLink(older, 'older'),
        neighbourLink(newer, 'newer')
      ),
      h('p', { class: 'mt-10 text-center' },
        h('a', { href: '/writings/', class: 'link-quiet' }, h('span', { 'aria-hidden': 'true' }, '←'), ' Back to all writings'))
    )
  );

  root.replaceChildren(article);
  window.TheFootnote && window.TheFootnote.observeReveal(root);
  // her signature from Site settings (falls back to "Fabiha")
  getSiteSettings().then((settings) => {
    const signature = settings && settings.signature;
    if (signature) article.querySelectorAll('[data-signature]').forEach((el) => { el.textContent = signature; });
  });
}

function renderNotFound() {
  document.title = 'Not found — The Footnote';
  root.replaceChildren(
    h('div', { class: 'container-page max-w-xl py-28 text-center lg:py-36' },
      h('p', { class: 'eyebrow' }, 'Page not found'),
      h('h1', { class: 'mt-4 text-display italic' }, 'Slipped between the shelves'),
      h('p', { class: 'mt-5 font-serif text-cocoa' }, 'This writing may have moved, or perhaps it was never written. There is plenty more to read.'),
      h('a', { href: '/writings/', class: 'btn btn-primary mt-9' }, 'Browse all writings')
    )
  );
}

/* Owner preview: /writings/<slug>/?preview=draft shows the unpublished draft.
   The draft is fetched through the secure /api — the server only answers the owner. */
async function loadPreview(slug) {
  const response = await fetch('/api/content?' + new URLSearchParams({ type: 'post', slug }), { credentials: 'same-origin', cache: 'no-store' });
  if (!response.ok) return null;
  const data = await response.json();
  return data.doc ? mapPost(data.doc) : null;
}

function previewBanner() {
  return h('div', { class: 'owner-preview-banner', role: 'status' },
    'Preview — this is how your draft will look. Visitors cannot see it until you publish.');
}

(async function start() {
  try {
    const slug = currentSlug();
    const wantsPreview = new URLSearchParams(location.search).get('preview') === 'draft' && ownerHint();
    if (wantsPreview) {
      const [draft, categories] = await Promise.all([loadPreview(slug), getCategories()]);
      if (draft) {
        renderPost({ post: draft, older: null, newer: null }, categories);
        root.prepend(previewBanner());
        document.title = 'Preview: ' + document.title;
        return;
      }
    }
    const [result, categories] = await Promise.all([getPostBySlug(slug), getCategories()]);
    if (result.post) renderPost(result, categories);
    else renderNotFound();
  } catch (err) {
    console.error(err);
    renderNotFound();
  }
})();
