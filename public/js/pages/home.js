/* =========================================================
   Homepage — fills "Featured writing" and "Recent writings"
   from Sanity, keeping the editorial layouts:
     1st recent: wide photo left, words right
     2nd recent: words left, tall photo right
     3rd recent: a poem card (for poetry) or a wide-photo row
   The HTML already in index.html is shown until this loads
   (and stays if JavaScript is off).
   ========================================================= */
import { getHomepagePosts, getCategories, formatDate, postUrl } from '../content.js';
import { h, richText, mediaFrame, metaLine, imageLink, readMore } from '../render.js';

const featuredEl = document.querySelector('[data-home-featured]');
const recentEl = document.querySelector('[data-home-recent]');

let categories = [];
const categoryTitle = (slug) => (categories.find((c) => c.slug === slug) || {}).title || '';
const titleLink = (post, cls = 'hover:text-rose-deep') => h('a', { href: postUrl(post), class: cls }, richText(post.title));

function featured(post) {
  return h('article', { 'data-edit': post.id ? 'post:' + post.id : null, class: 'group grid items-center gap-8 lg:grid-cols-12 lg:gap-14' },
    imageLink(post, mediaFrame(post.cover, { shape: 'landscape', sizes: '(min-width: 1024px) 55vw, 100vw' }), 'reveal lg:col-span-7'),
    h('div', { class: 'reveal max-w-2xl lg:col-span-5' },
      h('div', { class: 'flex flex-wrap items-center gap-x-4 gap-y-2' },
        h('span', { class: 'chip' }, categoryTitle(post.category)),
        h('time', { class: 'meta', datetime: post.date }, formatDate(post.date))
      ),
      h('h3', { class: 'mt-5 text-display' }, titleLink(post, 'transition-colors hover:text-rose-deep')),
      h('p', { class: 'mt-5 font-serif text-lede text-cocoa' }, post.excerpt),
      h('div', { class: 'mt-2' }, readMore(post, 'Read the full piece'))
    )
  );
}

function wideRow(post) {
  return h('article', { 'data-edit': post.id ? 'post:' + post.id : null, class: 'group grid items-center gap-7 md:grid-cols-12 md:gap-10 lg:gap-16' },
    imageLink(post, mediaFrame(post.cover, { shape: 'landscape', sizes: '(min-width: 768px) 55vw, 100vw' }), 'reveal md:col-span-6 lg:col-span-7'),
    h('div', { class: 'reveal md:col-span-6 lg:col-span-5' },
      metaLine(post, categoryTitle(post.category)),
      h('h3', { class: 'mt-4 text-title' }, titleLink(post)),
      h('p', { class: 'mt-4 font-serif text-cocoa' }, post.excerpt),
      readMore(post)
    )
  );
}

function tallRow(post) {
  return h('article', { 'data-edit': post.id ? 'post:' + post.id : null, class: 'group grid items-center gap-7 md:grid-cols-12 md:gap-10 lg:gap-16' },
    imageLink(post, mediaFrame(post.cover, { shape: 'portrait', className: 'mx-auto max-w-md md:max-w-none', sizes: '(min-width: 768px) 40vw, 100vw' }),
      'reveal md:order-2 md:col-span-5 md:col-start-8'),
    h('div', { class: 'reveal md:order-1 md:col-span-6 md:col-start-1 lg:col-span-5 lg:col-start-2' },
      metaLine(post, categoryTitle(post.category)),
      h('h3', { class: 'mt-4 text-title' }, titleLink(post)),
      h('p', { class: 'mt-4 font-serif text-cocoa' }, post.excerpt),
      readMore(post)
    )
  );
}

function poemCard(post) {
  return h('article', { 'data-edit': post.id ? 'post:' + post.id : null, class: 'reveal mx-auto max-w-3xl border-y border-line px-2 py-14 text-center sm:px-10 lg:py-16' },
    metaLine(post, categoryTitle(post.category)),
    h('h3', { class: 'mt-4 text-title italic' }, titleLink(post)),
    // whitespace-pre-line keeps the line breaks she types in the excerpt
    h('blockquote', { class: 'mx-auto mt-7 max-w-md whitespace-pre-line font-serif text-lg italic leading-loose text-cocoa' }, post.excerpt),
    readMore(post, 'Read the poem')
  );
}

function emptyNote(title, text) {
  return h('div', { class: 'reveal mx-auto max-w-xl py-10 text-center' },
    h('p', { class: 'text-2xl text-sand', 'aria-hidden': 'true' }, '✦'),
    h('p', { class: 'mt-3 font-display text-3xl italic text-ink' }, title),
    h('p', { class: 'mt-3 font-serif text-cocoa' }, text));
}

(async function start() {
  try {
    const [{ featured: top, recent }, cats] = await Promise.all([getHomepagePosts(3), getCategories()]);
    categories = cats;

    if (featuredEl) {
      if (top) featuredEl.replaceWith(featured(top));
      else {
        // Nothing published yet: a quiet note (and, for the owner, a "+ New writing" button)
        featuredEl.dataset.add = 'post';
        featuredEl.replaceChildren(emptyNote('The first page is still being written.', 'New writing will appear here soon.'));
      }
    }

    if (recentEl) {
      if (recent.length) {
        const rows = recent.map((post, i) => {
          if (i === 1) return tallRow(post);
          if (i === 2 && post.category === 'poetry') return poemCard(post);
          return wideRow(post);
        });
        recentEl.replaceChildren(...rows);
      } else {
        recentEl.replaceChildren(h('p', { class: 'py-6 text-center font-serif italic text-umber' }, 'More pages are on their way.'));
      }
    }
    window.TheFootnote && window.TheFootnote.observeReveal(document);
  } catch (err) {
    console.error(err); // the HTML already on the page stays as it is
  }
})();
