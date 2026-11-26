/* =========================================================
   SAMPLE CONTENT — temporary.
   In Phase 3 this file is replaced by real posts from Sanity.
   The shape of each post matches what Sanity will send, so the
   pages that display posts will not need to change.

   Body block types:
     { type: 'p',       text }                 paragraph (*words* become italic)
     { type: 'h2',      text }                 small heading inside the post
     { type: 'quote',   text, cite }           pull quote
     { type: 'image',   image }                one photograph (portrait or landscape)
     { type: 'gallery', images: [a, b] }       two photographs side by side
     { type: 'poem',    stanzas: [[lines]] }   verse, stanza by stanza

   Image shape: { src, alt, caption?, width, height, position? }
   width/height let the page reserve the right space before loading.
   ========================================================= */

const P = '/images/placeholders/';

export const categories = [
  { slug: 'book-reviews',      title: 'Book Reviews',      description: "Honest, unhurried thoughts on what I've read." },
  { slug: 'reading-journal',   title: 'Reading Journal',   description: 'Notes, underlines and page-by-page wanderings.' },
  { slug: 'personal-thoughts', title: 'Personal Thoughts', description: 'Small essays on everything in between.' },
  { slug: 'poetry',            title: 'Poetry',            description: 'Short verses, written in margins.' },
  { slug: 'reflections',       title: 'Reflections',       description: 'Looking back, slowly and kindly.' }
];

export const posts = [
  {
    slug: 'rereading-middlemarch-in-the-rain',
    title: 'On rereading *Middlemarch* in the rain',
    date: '2026-11-18',
    category: 'book-reviews',
    featured: true,
    excerpt: 'Some books wait for you. I first met Dorothea at nineteen and thought her foolish; this autumn, with the windows streaked grey, I found I had grown into her questions.',
    cover: { src: P + 'reading-desk.svg', alt: 'An open book on a reading desk beside a cup of coffee', width: 1200, height: 800 },
    body: [
      { type: 'p', text: 'Some books wait for you. I first met Dorothea Brooke at nineteen, in a library copy with a cracked spine, and I thought her foolish — all that longing to be useful, all that marrying of the wrong man for the right reasons. I finished it out of stubbornness and put it back on the shelf.' },
      { type: 'p', text: 'This autumn it rained for nine days straight, and on the third I took *Middlemarch* down again. I did not expect much. I expected, if anything, to feel clever about how much I had grown. Instead I found that I had simply grown into her questions.' },
      { type: 'image', image: { src: P + 'open-book.svg', alt: 'An open book with a pressed flower between the pages', caption: 'Chapter twenty, with a pressed flower I do not remember pressing.', width: 800, height: 800 } },
      { type: 'h2', text: 'The roar on the other side of silence' },
      { type: 'p', text: 'There is a passage in chapter twenty that I must have read the first time, because there is a faint pencil line beside it. I have no memory of drawing it. Reading it now felt like finding a letter from someone who knew me before I did.' },
      { type: 'quote', text: 'If we had a keen vision and feeling of all ordinary human life, it would be like hearing the grass grow and the squirrel’s heart beat, and we should die of that roar which lies on the other side of silence.', cite: 'George Eliot, Middlemarch' },
      { type: 'p', text: 'Eliot is generous in a way I did not have the patience for at nineteen. She lets every character be the centre of their own story — even Casaubon, even the people I wanted to dislike. The book is long because kindness is long.' },
      { type: 'gallery', images: [
        { src: P + 'flowers.svg', alt: 'Pink flowers in a glass vase', caption: 'The desk, day three.', width: 800, height: 1000 },
        { src: P + 'coffee-journal.svg', alt: 'A journal and a cup of coffee', caption: 'Notes in the margins of my own notebook.', width: 800, height: 1000 }
      ] },
      { type: 'p', text: 'I will not tell you whether you should read it. I will only say that if you once put it down, it may be worth picking up again on a grey afternoon. It will still be there. It is very good at waiting.' }
    ]
  },
  {
    slug: 'the-quiet-company-of-old-books',
    title: 'The quiet company of old books',
    date: '2026-11-10',
    category: 'reading-journal',
    featured: false,
    excerpt: 'Second-hand books arrive already lived in — a train ticket in chapter four, a name inked on the flyleaf. I have started keeping a list of the strangers who read before me.',
    cover: { src: P + 'bookshelf.svg', alt: 'A row of books on a wooden shelf', width: 1200, height: 800 },
    body: [
      { type: 'p', text: 'Second-hand books arrive already lived in. A train ticket tucked into chapter four. A name inked on the flyleaf in handwriting that leans to the left. Once, a pressed four-leaf clover that crumbled the moment I touched it.' },
      { type: 'p', text: 'I have started keeping a list — not of the books, but of the strangers who read them before me. *M. Hossain, 1998.* *For Ruby, who will understand page 112.* I have never found out what was on page 112, because the page is missing.' },
      { type: 'image', image: { src: P + 'bookshelf.svg', alt: 'Books on a shelf', caption: 'The shelf of second-hand finds, slowly taking over.', width: 1200, height: 800 } },
      { type: 'p', text: 'There is something companionable about it. Reading is supposed to be solitary, but a used book is never quite empty. Someone else sat with these sentences. Someone else, perhaps, underlined the same line and felt the same small jolt.' },
      { type: 'p', text: 'I try to leave something behind too: a bookmark, a light pencil star. A footnote for whoever comes next.' }
    ]
  },
  {
    slug: 'sunday-mornings-and-unfinished-chapters',
    title: 'Sunday mornings, coffee & unfinished chapters',
    date: '2026-11-02',
    category: 'personal-thoughts',
    featured: false,
    excerpt: 'My favourite ritual is the least productive one: a too-full cup, a notebook open to nothing in particular, and a novel I refuse to rush.',
    cover: { src: P + 'coffee-journal.svg', alt: 'A journal and a cup of coffee seen from above', width: 800, height: 1000, position: '50% 60%' },
    body: [
      { type: 'p', text: 'My favourite ritual is the least productive one. A too-full cup. A notebook open to nothing in particular. A novel I refuse to rush, read in the hour before the rest of the house wakes up.' },
      { type: 'image', image: { src: P + 'coffee-journal.svg', alt: 'A journal and a cup of coffee seen from above', caption: 'The only kind of planning I do on Sundays.', width: 800, height: 1000 } },
      { type: 'p', text: 'I used to feel guilty about it — as if a morning should be spent on something with a result. Now I think the result is the mood it leaves behind: slower, softer, a little more patient with the week.' },
      { type: 'h2', text: 'What the ritual needs' },
      { type: 'p', text: 'Not much. Light from the left. Something warm. A book that is not for work. Flowers if there are flowers, and no guilt if there are not.' },
      { type: 'gallery', images: [
        { src: P + 'flowers.svg', alt: 'Flowers in a vase', width: 800, height: 1000 },
        { src: P + 'hero-books.svg', alt: 'A stack of books with a cup of tea', width: 800, height: 1000 }
      ] },
      { type: 'p', text: 'The chapter usually stays unfinished. That is part of the point. There is always next Sunday.' }
    ]
  },
  {
    slug: 'what-the-margins-remember',
    title: 'What the margins remember',
    date: '2026-10-27',
    category: 'poetry',
    featured: false,
    excerpt: 'I leave small notes in borrowed margins, a pencilled star, a folded corner — proof that someone sat here once, and the sentence held her, too.',
    cover: { src: P + 'open-book.svg', alt: 'An open book with a pressed flower between the pages', width: 800, height: 800 },
    body: [
      { type: 'poem', stanzas: [
        ['I leave small notes in borrowed margins,', 'a pencilled star, a folded corner —', 'proof that someone sat here once,', 'and the sentence held her, too.'],
        ['The library will rub them out.', 'Someone careful, with a soft eraser,', 'will make the page forget me', 'the way pages are meant to.'],
        ['But somewhere, in a quieter copy,', 'a line I loved is still underlined,', 'waiting for the next reader', 'to stop, and wonder who.']
      ] }
    ]
  },
  {
    slug: 'keeping-a-commonplace-book',
    title: 'Why I keep a commonplace book',
    date: '2026-10-14',
    category: 'personal-thoughts',
    featured: false,
    excerpt: 'A notebook for other people’s sentences. It began as a way to remember what I read, and became a way to notice what I needed.',
    cover: { src: P + 'flowers.svg', alt: 'Soft pink flowers in a glass vase beside two books', width: 800, height: 1000, position: '50% 40%' },
    body: [
      { type: 'p', text: 'A commonplace book is a notebook for other people’s sentences. Readers have kept them for centuries — copying out lines that struck them, recipes, prayers, the odd overheard remark.' },
      { type: 'p', text: 'Mine began as a way to remember what I read. It became, without my noticing, a record of what I needed. Flip back through any month and you can tell what kind of month it was by what I chose to copy.' },
      { type: 'quote', text: 'The quotes we keep are a portrait of the person keeping them.', cite: 'From the first page of my notebook' },
      { type: 'p', text: 'If you want to start one, start small. One line a week. Write the page number. Write the date. Future you will be grateful for both.' }
    ]
  },
  {
    slug: 'a-year-of-reading-slowly',
    title: 'A year of reading slowly',
    date: '2026-09-30',
    category: 'reflections',
    featured: false,
    excerpt: 'I stopped counting the books. I started counting the afternoons. This is what changed.',
    cover: { src: P + 'hero-books.svg', alt: 'A stack of books with a cup of tea and a small vase of flowers', width: 800, height: 1000, position: '50% 55%' },
    body: [
      { type: 'p', text: 'At the start of the year I deleted my reading goal. No number, no challenge, no little progress bar. I wanted to see what would happen if reading stopped being a race.' },
      { type: 'p', text: 'I read fewer books. I remember more of them. I reread three, abandoned five without guilt, and spent an entire week on a single collection of short stories because each one needed a day to settle.' },
      { type: 'image', image: { src: P + 'hero-books.svg', alt: 'A stack of books with a cup of tea', caption: 'Fewer books, longer afternoons.', width: 800, height: 1000 } },
      { type: 'p', text: 'I stopped counting the books and started counting the afternoons. It turns out that is a much better number.' }
    ]
  }
];
