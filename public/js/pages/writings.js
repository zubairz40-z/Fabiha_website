/* =========================================================
   Writings archive — /writings/
   - Category filter (also works from links like /writings/?category=poetry)
   - Newest / oldest order
   - Posts grouped by month, with a large "lead" post on top
   ========================================================= */
import { getPosts, getCategories, formatMonth, postUrl } from '../content.js';
import { h, richText, mediaFrame, metaLine, imageLink, readMore } from '../render.js';

const listEl = document.querySelector('[data-post-list]');
const filtersEl = document.querySelector('[data-filters]');
const orderBtn = document.querySelector('[data-order]');
const statusEl = document.querySelector('[data-status]');

const params = new URLSearchParams(location.search);
const state = {
  category: params.get('category') || 'all',
  order: params.get('order') === 'oldest' ? 'oldest' : 'newest'
};

let allPosts = [];
let categories = [];
const categoryTitle = (slug) => (categories.find((c) => c.slug === slug) || {}).title || '';

/* ---------- Building blocks ---------- */

function leadPost(post) {
  return h('article', { 'data-edit': post.id ? 'post:' + post.id : null, class: 'group reveal grid items-center gap-7 border-b border-line pb-16 md:gap-10 lg:grid-cols-12 lg:gap-14 lg:pb-20' },
    imageLink(post, mediaFrame(post.cover, { shape: 'landscape', eager: true, sizes: '(min-width: 1024px) 55vw, 100vw' }), 'lg:col-span-7'),
    h('div', { class: 'max-w-2xl lg:col-span-5' },
      h('p', { class: 'eyebrow mb-4' }, 'Latest'),
      metaLine(post, categoryTitle(post.category), 'long'),
      h('h2', { class: 'mt-4 text-display' }, h('a', { href: postUrl(post), class: 'transition-colors hover:text-rose-deep' }, richText(post.title))),
      h('p', { class: 'mt-5 font-serif text-lede text-cocoa' }, post.excerpt),
      readMore(post, 'Read the full piece')
    )
  );
}

function postCard(post) {
  return h('article', { 'data-edit': post.id ? 'post:' + post.id : null, class: 'group reveal flex flex-col' },
    imageLink(post, mediaFrame(post.cover, { shape: 'landscape', sizes: '(min-width: 1024px) 30vw, (min-width: 640px) 50vw, 100vw' })),
    h('div', { class: 'mt-6 flex flex-1 flex-col' },
      metaLine(post, categoryTitle(post.category)),
      h('h3', { class: 'mt-3 font-display text-[1.6rem] leading-tight lg:text-[1.75rem]' },
        h('a', { href: postUrl(post), class: 'transition-colors hover:text-rose-deep' }, richText(post.title))),
      h('p', { class: 'mt-3 line-clamp-3 font-serif text-[0.95rem] leading-relaxed text-cocoa' }, post.excerpt),
      h('div', { class: 'mt-auto' }, readMore(post))
    )
  );
}

// A single post in a month gets a wide row instead of a lonely card
function postRow(post) {
  return h('article', { 'data-edit': post.id ? 'post:' + post.id : null, class: 'group reveal grid items-center gap-6 sm:grid-cols-12 sm:gap-8 lg:gap-12' },
    imageLink(post, mediaFrame(post.cover, { shape: 'landscape', sizes: '(min-width: 640px) 45vw, 100vw' }), 'sm:col-span-6 lg:col-span-5'),
    h('div', { class: 'sm:col-span-6 lg:col-span-6' },
      metaLine(post, categoryTitle(post.category)),
      h('h3', { class: 'mt-3 text-title' },
        h('a', { href: postUrl(post), class: 'transition-colors hover:text-rose-deep' }, richText(post.title))),
      h('p', { class: 'mt-3 font-serif text-cocoa' }, post.excerpt),
      readMore(post)
    )
  );
}

function monthGroup(label, posts) {
  // Layout follows how many pieces the month has, so there are no empty columns
  const grid = posts.length === 1
    ? postRow(posts[0])
    : h('div', {
        class: 'grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:gap-x-10 ' + (posts.length >= 3 ? 'lg:grid-cols-3' : '')
      }, posts.map(postCard));

  return h('section', { class: 'mt-16 first:mt-0 lg:mt-20' },
    h('div', { class: 'mb-8 flex items-center gap-5 lg:mb-10' },
      h('h2', { class: 'shrink-0 font-display text-2xl italic text-ink lg:text-[1.75rem]' }, label),
      h('span', { class: 'h-px flex-1 bg-line' }),
      h('span', { class: 'meta shrink-0' }, posts.length + (posts.length === 1 ? ' piece' : ' pieces'))
    ),
    grid
  );
}

function emptyState() {
  const all = state.category === 'all';
  return h('div', { class: 'reveal mx-auto max-w-md py-20 text-center' },
    h('p', { class: 'text-3xl text-sand', 'aria-hidden': 'true' }, '✦'),
    h('p', { class: 'mt-4 font-display text-3xl italic' }, all ? 'The first page is still being written' : 'Nothing here yet'),
    h('p', { class: 'mt-3 font-serif text-cocoa' }, all
      ? 'New writings will appear here soon.'
      : 'No writings in this category so far — new pages are on their way.'),
    all ? null : h('button', { type: 'button', class: 'btn btn-ghost mt-8', 'data-show-all': '' }, 'See all writings')
  );
}

/* ---------- Filters ---------- */

function renderFilters() {
  const options = [{ slug: 'all', title: 'All' }, ...categories];
  filtersEl.replaceChildren(...options.map((c) =>
    h('button', {
      type: 'button',
      'data-category': c.slug,
      'aria-pressed': String(state.category === c.slug),
      class: 'shrink-0 rounded-full border border-line px-4 py-2 font-sans text-[0.7rem] font-medium uppercase tracking-[0.16em] text-cocoa transition-colors duration-300 hover:border-ink hover:text-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-ivory'
    }, c.title)
  ));
}

/* ---------- Main render ---------- */

function render() {
  let list = state.category === 'all' ? allPosts : allPosts.filter((p) => p.category === state.category);
  if (state.order === 'oldest') list = [...list].reverse();

  orderBtn.textContent = state.order === 'newest' ? 'Newest first' : 'Oldest first';
  orderBtn.setAttribute('aria-label', 'Order: ' + orderBtn.textContent + '. Change order');

  const label = state.category === 'all' ? 'All writings' : categoryTitle(state.category);
  statusEl.textContent = label + ' · ' + list.length + (list.length === 1 ? ' piece' : ' pieces');
  document.title = (state.category === 'all' ? 'Writings' : label) + ' — The Footnote';

  if (!list.length) {
    listEl.replaceChildren(emptyState());
  } else {
    const blocks = [];
    let rest = list;
    // The newest piece gets the large editorial treatment
    if (state.order === 'newest' && list.length > 2) {
      blocks.push(leadPost(list[0]));
      rest = list.slice(1);
    }
    // Group the rest by month for easy chronological browsing
    const groups = new Map();
    rest.forEach((p) => {
      const key = formatMonth(p.date);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(p);
    });
    const groupWrap = h('div', { class: blocks.length ? 'mt-16 lg:mt-20' : '' },
      [...groups].map(([month, posts]) => monthGroup(month, posts)));
    blocks.push(groupWrap);
    listEl.replaceChildren(...blocks);
  }
  renderFilters();
  window.TheFootnote && window.TheFootnote.observeReveal(listEl);
}

function updateUrl() {
  const p = new URLSearchParams();
  if (state.category !== 'all') p.set('category', state.category);
  if (state.order === 'oldest') p.set('order', 'oldest');
  const qs = p.toString();
  history.replaceState(null, '', location.pathname + (qs ? '?' + qs : ''));
}

/* ---------- Events ---------- */

filtersEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-category]');
  if (!btn) return;
  state.category = btn.dataset.category;
  updateUrl();
  render();
});

orderBtn.addEventListener('click', () => {
  state.order = state.order === 'newest' ? 'oldest' : 'newest';
  updateUrl();
  render();
});

listEl.addEventListener('click', (e) => {
  if (!e.target.closest('[data-show-all]')) return;
  state.category = 'all';
  updateUrl();
  render();
});

/* ---------- Start ---------- */

(async function start() {
  try {
    [allPosts, categories] = await Promise.all([getPosts(), getCategories()]);
    if (state.category !== 'all' && !categories.some((c) => c.slug === state.category)) state.category = 'all';
    render();
  } catch (err) {
    console.error(err);
    listEl.replaceChildren(h('p', { class: 'py-20 text-center font-serif text-cocoa' },
      'The writings could not be loaded just now. Please refresh the page in a moment.'));
  }
})();
