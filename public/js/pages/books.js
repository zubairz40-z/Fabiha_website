/* =========================================================
   Bookshelf — /books/
   Three shelves: Currently reading · Read · Want to read
   ========================================================= */
import { getBooks, formatDate, postUrl } from '../content.js';
import { h, spansText, bookCover, stars } from '../render.js';

const shelves = {
  reading: document.querySelector('[data-shelf="reading"]'),
  read: document.querySelector('[data-shelf="read"]'),
  want: document.querySelector('[data-shelf="want"]')
};
const counts = {
  reading: document.querySelector('[data-shelf-count="reading"]'),
  read: document.querySelector('[data-shelf-count="read"]'),
  want: document.querySelector('[data-shelf-count="want"]')
};

// Real books carry their ID, shelf and title so Owner Edit Mode can offer Edit / Delete / Move
const editAttr = (book) => (book.sample ? {} : { 'data-edit': 'book:' + book.id, 'data-status': book.status, 'data-title': book.title });

function relatedLink(book) {
  if (!book.relatedPost) return null;
  return h('a', { href: postUrl(book.relatedPost), class: 'link-quiet mt-5' }, 'Read my writing about it ', h('span', { 'aria-hidden': 'true' }, '→'));
}

function reviewBlocks(book) {
  const parts = book.review.filter((b) => b.spans).map((b) => h('p', { class: 'mt-3 first:mt-0' }, spansText(b.spans)));
  if (book.thoughts) parts.push(h('p', { class: 'mt-3 whitespace-pre-line italic first:mt-0' }, book.thoughts));
  return parts;
}

/* Currently reading: large, one per row */
function readingBook(book) {
  return h('article', { class: 'reveal grid items-center gap-8 md:grid-cols-12 md:gap-12', ...editAttr(book) },
    h('div', { class: 'mx-auto w-full max-w-[15rem] md:col-span-4 md:max-w-none lg:col-span-3' }, bookCover(book, { eager: true })),
    h('div', { class: 'md:col-span-8 lg:col-span-8 lg:col-start-5' },
      h('p', { class: 'eyebrow' }, 'On the nightstand'),
      h('h3', { class: 'mt-3 text-display italic' }, book.title),
      h('p', { class: 'meta mt-3' }, book.author,
        book.progressNote ? h('span', { class: 'ml-3 rounded-full bg-rose-soft px-3 py-1 normal-case tracking-normal text-rose-ink' }, book.progressNote) : null),
      book.description ? h('p', { class: 'mt-6 max-w-2xl font-serif text-lede text-cocoa' }, book.description) : null,
      ...(book.review.length || book.thoughts ? [h('div', { class: 'mt-5 max-w-2xl font-serif text-cocoa' }, reviewBlocks(book))] : []),
      book.startedAt ? h('p', { class: 'meta mt-6' }, 'Started ' + formatDate(book.startedAt)) : null,
      relatedLink(book)
    )
  );
}

/* Read: a grid of covers with a fold-out review */
function readBook(book) {
  const hasReview = book.review.length || book.thoughts;
  return h('article', { class: 'reveal flex flex-col', ...editAttr(book) },
    bookCover(book),
    h('h3', { class: 'mt-5 font-display text-2xl leading-tight' }, book.title),
    h('p', { class: 'meta mt-2' }, book.author),
    h('div', { class: 'mt-2 flex flex-wrap items-center gap-x-3 gap-y-1' },
      stars(book.rating),
      book.finishedAt ? h('span', { class: 'meta' }, formatDate(book.finishedAt, 'month')) : null),
    book.description ? h('p', { class: 'mt-3 font-serif text-sm leading-relaxed text-cocoa' }, book.description) : null,
    hasReview
      ? h('details', { class: 'group/details mt-4' },
          h('summary', { class: 'link-quiet cursor-pointer list-none [&::-webkit-details-marker]:hidden' },
            h('span', { class: 'group-open/details:hidden' }, 'My thoughts'),
            h('span', { class: 'hidden group-open/details:inline' }, 'Close'), ' ',
            h('span', { 'aria-hidden': 'true', class: 'inline-block transition-transform group-open/details:rotate-90' }, '→')),
          h('div', { class: 'mt-3 border-l border-rose pl-4 font-serif text-sm leading-relaxed text-cocoa' }, reviewBlocks(book)))
      : null,
    relatedLink(book)
  );
}

/* Want to read: a quiet list */
function wantBook(book) {
  return h('li', { class: 'reveal flex items-center gap-5 py-4', ...editAttr(book) },
    h('div', { class: 'w-14 shrink-0 [&_.book-cover]:gap-1 [&_.book-cover]:p-1 [&_.book-cover__author]:hidden [&_.book-cover__rule]:hidden [&_.book-cover__title]:text-[0.55rem]' },
      bookCover(book, { sizes: '4rem' })),
    h('div', {},
      h('p', { class: 'font-display text-xl leading-snug' }, book.title),
      h('p', { class: 'meta mt-1' }, book.author))
  );
}

function empty(message) {
  return h('p', { class: 'py-6 font-serif italic text-umber' }, message);
}

function render(books) {
  const by = (status) => books.filter((b) => b.status === status);
  const reading = by('reading'), read = by('read'), want = by('want');

  shelves.reading.replaceChildren(...(reading.length ? reading.map(readingBook) : [empty('Nothing on the nightstand just now.')]));
  shelves.read.replaceChildren(...(read.length ? read.map(readBook) : [empty('No finished books on this shelf yet.')]));
  // inside a list, the empty message must itself be a list item (for screen readers)
  shelves.want.replaceChildren(...(want.length ? want.map(wantBook) : [h('li', { class: 'sm:col-span-2 lg:col-span-3' }, empty('The wish list is empty — for now.'))]));

  const label = (n) => n + (n === 1 ? ' book' : ' books');
  counts.reading.textContent = label(reading.length);
  counts.read.textContent = label(read.length);
  counts.want.textContent = label(want.length);

  window.TheFootnote && window.TheFootnote.observeReveal(document);
  document.dispatchEvent(new CustomEvent('footnote:books-ready'));
}

(async function start() {
  try {
    render(await getBooks());
  } catch (error) {
    console.error(error);
    shelves.reading.replaceChildren(empty('The bookshelf could not be loaded just now. Please refresh in a moment.'));
  }
})();
