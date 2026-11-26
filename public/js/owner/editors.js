/* =========================================================
   The editing panels:
     openPostEditor(id?)        a writing (draft → preview → publish)
     openPostsManager()         every writing, with search and status
     openBookEditor(id?, opts)  a book on the Bookshelf
     openCategoriesManager()    add / rename / reorder / delete categories
     openSectionEditor(key)     homepage, About and site-wide words & photos
   Every change goes through /api, where it is checked again.
   ========================================================= */
import { h } from '../render.js';
import { api, ApiError } from './api.js';
import { openPanel, button, spacer, toast, confirmDialog } from './ui.js';
import { textField, selectField, checkField, dateField, numberField, slugify, fieldset, note } from './fields.js';
import { photoField } from './photo-field.js';
import { richTextEditor } from './rich-text.js';

const today = () => new Date().toISOString().slice(0, 10);
const reloadSoon = (url) => setTimeout(() => { if (url) location.href = url; else location.reload(); }, 700);
const refOf = (v) => (v && (v._ref || v)) || '';
/** Compare form contents while ignoring Sanity's internal item keys. */
const snapshot = (data) => JSON.stringify(data, (k, v) => (k === '_key' ? undefined : v));

/** Show server or local problems at the top of the panel. */
function showProblem(panel, error, fallback = 'Something went wrong.') {
  if (error instanceof ApiError && error.errors.length) panel.showErrors(error.message, error.errors);
  else panel.showErrors(error && error.message ? error.message : fallback);
}

/** Run an async action with the panel's buttons disabled. */
async function busy(panel, fn) {
  panel.clearErrors();
  panel.setBusy(true);
  try { return await fn(); } finally { panel.setBusy(false); }
}

/* =========================================================
   WRITINGS
   ========================================================= */

export async function openPostEditor(id = null) {
  const [categoriesRes, booksRes, postRes] = await Promise.all([
    api.get('category'),
    api.get('book'),
    id ? api.get('post', { id }) : Promise.resolve({ doc: null })
  ]);
  const doc = postRes.doc || {};
  const status = doc._status || { draft: false, published: false };
  let currentId = id;
  let slugTouched = Boolean(doc.slug && doc.slug.current);

  const title = textField({ label: 'Title', value: doc.title, max: 140, hint: 'Wrap words in *asterisks* to show them in italics, e.g. On rereading *Middlemarch*.',
    onInput: (v) => { if (!slugTouched) slug.set(slugify(v)); } });
  const slug = textField({ label: 'Web address name', value: doc.slug && doc.slug.current, max: 96,
    hint: 'The end of the address: /writings/your-words-here/ — small letters, numbers and dashes.' });
  slug.input.addEventListener('input', () => { slugTouched = true; });
  const date = dateField({ label: 'Publication date', value: doc.publishedAt || today() });
  const category = selectField({ label: 'Category', value: refOf(doc.category), empty: 'Choose a category…',
    options: categoriesRes.list.map((c) => ({ value: c.id, label: c.title })) });
  const excerpt = textField({ label: 'Short excerpt', value: doc.excerpt, max: 320, multiline: true, rows: 3,
    hint: 'One or two sentences shown on the homepage and in the writings list.' });
  const cover = photoField({ label: 'Featured photograph', value: doc.coverImage, hint: 'Shown large at the top of the writing and in lists. Tap the photo to choose the part that should always stay in view.' });
  const body = richTextEditor({ value: doc.body || [], mode: 'full', placeholder: 'Start writing…' });
  const featured = checkField({ label: 'Feature this writing on the homepage', value: doc.featured, hint: 'Only one writing is featured at a time.' });
  const relatedBook = selectField({ label: 'Related book (optional)', value: refOf(doc.relatedBook), empty: 'None',
    options: booksRes.list.map((b) => ({ value: b.id, label: `${b.title} — ${b.author}` })) });

  const getData = () => ({
    title: title.get(),
    slug: slug.get(),
    publishedAt: date.get(),
    category: category.get() || null,
    excerpt: excerpt.get(),
    coverImage: cover.getValue(),
    body: body.getValue(),
    featured: featured.get(),
    relatedBook: relatedBook.get() || null
  });
  let saved = snapshot(getData());
  const isDirty = () => snapshot(getData()) !== saved;

  const statusLine = h('p', { class: 'owner-hint', style: 'margin:0 0 1.25rem' });
  const renderStatus = () => {
    const label = status.published && status.draft ? ['Published · has unpublished changes', 'both']
      : status.published ? ['Published', 'live'] : currentId ? ['Draft — not on the website yet', 'draft'] : ['New writing — not saved yet', 'draft'];
    statusLine.replaceChildren(h('span', { class: 'owner-badge owner-badge--' + label[1] }, label[0]));
  };
  renderStatus();

  const localProblems = () => {
    const problems = [];
    const photoErr = cover.validate();
    if (photoErr) problems.push(photoErr);
    problems.push(...body.validate());
    if (!title.get()) { problems.push('Title is required.'); title.setError('Please add a title.'); }
    return problems;
  };

  async function saveDraft({ quiet = false } = {}) {
    const problems = localProblems();
    if (problems.length) { panel.showErrors('Please check these details:', problems); return false; }
    try {
      const res = await api.save('post', getData(), currentId);
      currentId = res.id;
      status.draft = true;
      saved = snapshot(getData());
      renderStatus();
      deleteBtn.hidden = false;
      if (!quiet) toast('Draft saved — not public yet.');
      return true;
    } catch (error) {
      showProblem(panel, error);
      return false;
    }
  }

  const deleteBtn = button('Delete', { variant: 'danger', onClick: async () => {
    if (!currentId) return panel.forceClose();
    if (!(await confirmDialog({ title: 'Delete this writing?', message: 'It will be removed from the website and cannot be recovered.', confirmLabel: 'Delete permanently', danger: true }))) return;
    await busy(panel, async () => {
      try {
        await api.remove('post', currentId);
        toast('Writing deleted.');
        panel.forceClose();
        reloadSoon(location.pathname.startsWith('/writings/') && location.pathname !== '/writings/' ? '/writings/' : null);
      } catch (error) { showProblem(panel, error); }
    });
  } });
  deleteBtn.hidden = !currentId;

  const previewBtn = button('Preview', { onClick: () => busy(panel, async () => {
    if (!slug.get()) { slug.setError('Add a web address name to preview.'); return; }
    if ((isDirty() || !status.draft && !status.published) && !(await saveDraft({ quiet: true }))) return;
    window.open('/writings/' + encodeURIComponent(slug.get()) + '/?preview=draft', '_blank', 'noopener');
  }) });

  const saveBtn = button('Save draft', { onClick: () => busy(panel, () => saveDraft()) });

  const publishBtn = button(status.published ? 'Publish changes' : 'Publish', { variant: 'primary', onClick: () => busy(panel, async () => {
    if (!(await saveDraft({ quiet: true }))) return;
    try {
      await api.publish(currentId);
      toast('Published — it is now on the website.');
      panel.forceClose();
      reloadSoon();
    } catch (error) { showProblem(panel, error); }
  }) });

  const unpublishLink = button('Unpublish (keep as draft)', { small: true, variant: 'danger', onClick: () => busy(panel, async () => {
    if (!(await confirmDialog({ title: 'Take this writing off the website?', message: 'Visitors will no longer see it. Your words are kept as a private draft.', confirmLabel: 'Unpublish' }))) return;
    try {
      await api.unpublish(currentId);
      toast('Unpublished — kept as a draft.');
      panel.forceClose();
      reloadSoon(location.pathname.startsWith('/writings/') && location.pathname !== '/writings/' ? '/writings/' : null);
    } catch (error) { showProblem(panel, error); }
  }) });
  unpublishLink.hidden = !status.published;

  const form = h('div', {},
    h('div', { class: 'flex flex-wrap items-center justify-between gap-2', style: 'margin-bottom:1rem' }, statusLine, unpublishLink),
    title.el, slug.el,
    h('div', { class: 'owner-row owner-row--2' }, date.el, category.el),
    excerpt.el,
    cover.el,
    h('div', { class: 'owner-field' }, h('span', { class: 'owner-label' }, 'The writing'), body.el,
      h('p', { class: 'owner-hint' }, 'Use + Photo, + Photos side by side and + Poem to add them where the cursor is.')),
    fieldset('Extras', featured.el, relatedBook.el)
  );

  const panel = openPanel({
    title: id ? 'Edit writing' : 'New writing',
    body: form,
    isDirty,
    actions: [deleteBtn, spacer(), previewBtn, saveBtn, publishBtn]
  });
}

export async function openPostsManager() {
  const res = await api.get('post');
  const search = textField({ label: 'Search writings', placeholder: 'Type a title…' });
  const list = h('div', { class: 'owner-list', style: 'margin-top:1.25rem' });

  const render = () => {
    const q = search.get().toLowerCase();
    const rows = res.list.filter((p) => !q || String(p.title || '').toLowerCase().includes(q));
    list.replaceChildren(...(rows.length ? rows.map((p) => {
      const badge = p.published && p.draft ? ['Changes not published', 'both'] : p.published ? ['Published', 'live'] : ['Draft', 'draft'];
      const edit = button('Edit', { small: true, onClick: () => openPostEditor(p.id) });
      return h('div', { class: 'owner-list__row' },
        h('div', { class: 'owner-list__main' },
          h('p', { class: 'owner-list__title' }, String(p.title || 'Untitled').replace(/\*/g, '')),
          h('p', { class: 'owner-list__meta' },
            h('span', { class: 'owner-badge owner-badge--' + badge[1] }, badge[0]), ' ',
            [p.category, p.publishedAt].filter(Boolean).join(' · '))),
        edit);
    }) : [h('p', { class: 'owner-hint', style: 'padding:1rem 0' }, res.list.length ? 'No writings match your search.' : 'No writings yet — start your first one!')]));
  };
  search.input.addEventListener('input', render);
  render();

  openPanel({
    title: 'Your writings',
    body: h('div', {}, search.el, list),
    actions: [spacer(), button('+ New writing', { variant: 'primary', onClick: () => openPostEditor() })]
  });
}

/* =========================================================
   BOOKS
   ========================================================= */

export async function openBookEditor(id = null, { status: initialStatus = 'want' } = {}) {
  const [bookRes, postsRes] = await Promise.all([
    id ? api.get('book', { id }) : Promise.resolve({ doc: null }),
    api.get('post')
  ]);
  const doc = bookRes.doc || {};

  const titleF = textField({ label: 'Title', value: doc.title, max: 160 });
  const author = textField({ label: 'Author', value: doc.author, max: 120 });
  const shelf = selectField({ label: 'Shelf', value: doc.status || initialStatus, options: [
    { value: 'reading', label: 'Currently reading' }, { value: 'read', label: 'Read' }, { value: 'want', label: 'Want to read' }
  ], hint: 'A book on "Currently reading" also appears in the homepage card.' });
  const cover = photoField({ label: 'Book photograph', value: doc.cover, hint: 'Without a photo, the book shows a simple typeset cover.' });
  const progress = textField({ label: 'Progress note (optional)', value: doc.progressNote, max: 60, placeholder: 'e.g. page 214' });
  const description = textField({ label: 'Short description', value: doc.description, max: 400, multiline: true, rows: 3 });
  const review = richTextEditor({ value: doc.review || [], mode: 'simple', small: true, placeholder: 'Your review…' });
  const thoughts = textField({ label: 'Personal thoughts', value: doc.thoughts, max: 2000, multiline: true, rows: 4 });
  const rating = selectField({ label: 'Rating', value: doc.rating || '', empty: 'No rating', options: [1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: '★'.repeat(n) + ' (' + n + ')' })) });
  const started = dateField({ label: 'Started reading', value: doc.startedAt });
  const finished = dateField({ label: 'Finished reading', value: doc.finishedAt });
  const relatedPost = selectField({ label: 'Related writing (optional)', value: refOf(doc.relatedPost), empty: 'None',
    options: postsRes.list.filter((p) => p.published).map((p) => ({ value: p.id, label: String(p.title || '').replace(/\*/g, '') })) });
  const order = numberField({ label: 'Display order (optional)', value: doc.order, hint: 'Lower numbers appear first on the shelf.' });

  const getData = () => ({
    title: titleF.get(), author: author.get(), status: shelf.get(), cover: cover.getValue(),
    progressNote: progress.get(), description: description.get(), review: review.getValue(), thoughts: thoughts.get(),
    rating: rating.get() || null, startedAt: started.get() || null, finishedAt: finished.get() || null,
    relatedPost: relatedPost.get() || null, order: order.get() === '' ? null : order.get()
  });
  const saved = snapshot(getData());

  const save = () => busy(panel, async () => {
    const problems = [cover.validate(), ...review.validate()].filter(Boolean);
    if (!titleF.get()) problems.push('Title is required.');
    if (!author.get()) problems.push('Author is required.');
    if (problems.length) return panel.showErrors('Please check these details:', problems);
    try {
      await api.save('book', getData(), id);
      toast('Book saved.');
      panel.forceClose();
      reloadSoon();
    } catch (error) { showProblem(panel, error); }
  });

  const remove = button('Delete', { variant: 'danger', onClick: async () => {
    if (!(await confirmDialog({ title: `Delete “${doc.title}”?`, message: 'The book will be removed from your Bookshelf.', confirmLabel: 'Delete book', danger: true }))) return;
    await busy(panel, async () => {
      try { await api.remove('book', id); toast('Book deleted.'); panel.forceClose(); reloadSoon(); } catch (error) { showProblem(panel, error); }
    });
  } });
  remove.hidden = !id;

  const panel = openPanel({
    title: id ? 'Edit book' : 'Add a book',
    body: h('div', {},
      h('div', { class: 'owner-row owner-row--2' }, titleF.el, author.el),
      h('div', { class: 'owner-row owner-row--2' }, shelf.el, progress.el),
      cover.el, description.el,
      h('div', { class: 'owner-field' }, h('span', { class: 'owner-label' }, 'Review'), review.el),
      thoughts.el,
      fieldset('Details', h('div', { class: 'owner-row owner-row--2' }, rating.el, order.el),
        h('div', { class: 'owner-row owner-row--2' }, started.el, finished.el), relatedPost.el)
    ),
    isDirty: () => snapshot(getData()) !== saved,
    actions: [remove, spacer(), button('Cancel', { onClick: () => panel.close() }), button('Save book', { variant: 'primary', onClick: save })]
  });
}

/* =========================================================
   CATEGORIES
   ========================================================= */

export async function openCategoriesManager() {
  const res = await api.get('category');
  const rows = res.list.map((c) => h('div', { class: 'owner-list__row' },
    h('div', { class: 'owner-list__main' },
      h('p', { class: 'owner-list__title' }, c.title),
      h('p', { class: 'owner-list__meta' }, `${c.uses} writing${c.uses === 1 ? '' : 's'}`, c.description ? ' · ' + c.description : '')),
    button('Edit', { small: true, onClick: () => openCategoryEditor(c) })));

  openPanel({
    title: 'Categories',
    body: h('div', {},
      note('Categories appear as tiles on the homepage, as filters on the Writings page and on the About page. They update automatically.'),
      h('div', { class: 'owner-list', style: 'margin-top:1.25rem' }, rows.length ? rows : h('p', { class: 'owner-hint' }, 'No categories yet.'))),
    actions: [spacer(), button('+ Add category', { variant: 'primary', onClick: () => openCategoryEditor(null, res.list.length + 1) })]
  });
}

function openCategoryEditor(cat, nextOrder = 1) {
  const c = cat || {};
  let slugTouched = Boolean(c.slug);
  const name = textField({ label: 'Name', value: c.title, max: 40, onInput: (v) => { if (!slugTouched) slug.set(slugify(v)); } });
  const slug = textField({ label: 'Web address name', value: c.slug, max: 60, hint: 'Used in links like /writings/?category=book-reviews. Changing it updates every link on the site automatically.' });
  slug.input.addEventListener('input', () => { slugTouched = true; });
  const description = textField({ label: 'Short description', value: c.description, max: 120 });
  const order = numberField({ label: 'Display order', value: c.order ?? nextOrder, hint: 'Lower numbers appear first.' });
  const getData = () => ({ title: name.get(), slug: slug.get(), description: description.get(), order: order.get() === '' ? null : order.get() });
  const saved = snapshot(getData());

  const remove = button('Delete', { variant: 'danger', onClick: async () => {
    if (c.uses > 0) {
      panel.showErrors(`“${c.title}” is used by ${c.uses} writing${c.uses === 1 ? '' : 's'}. Move ${c.uses === 1 ? 'it' : 'them'} to another category first.`);
      return;
    }
    if (!(await confirmDialog({ title: `Delete “${c.title}”?`, message: 'It will disappear from the homepage, filters and About page.', confirmLabel: 'Delete category', danger: true }))) return;
    await busy(panel, async () => {
      try { await api.remove('category', c.id); toast('Category deleted.'); panel.forceClose(); reloadSoon(); } catch (error) { showProblem(panel, error); }
    });
  } });
  remove.hidden = !c.id;

  const panel = openPanel({
    title: c.id ? 'Edit category' : 'New category',
    body: h('div', {}, name.el, slug.el, description.el, order.el),
    isDirty: () => snapshot(getData()) !== saved,
    actions: [remove, spacer(), button('Back', { onClick: () => openCategoriesManager() }),
      button('Save category', { variant: 'primary', onClick: () => busy(panel, async () => {
        if (!name.get()) return name.setError('Please add a name.');
        try {
          // new categories get a fresh random ID from the server, so they can never overwrite another one
          await api.save('category', getData(), c.id || undefined);
          toast('Category saved.');
          panel.forceClose();
          reloadSoon();
        } catch (error) { showProblem(panel, error); }
      }) })]
  });
}

/* =========================================================
   PAGE SECTIONS (homepage, About, site-wide)
   field: [path, label, kind, max, hint]
   kinds: text | textarea | photo | photos | simpleText | email | url
   ========================================================= */

const SECTIONS = {
  'home:hero': { doc: 'homePage', title: 'Introduction', fields: [
    ['hero.eyebrow', 'Small label above the heading', 'text', 80],
    ['hero.heading', 'Heading', 'text', 120, 'Wrap words in *asterisks* for rose italics, e.g. Pages, petals *&* quiet thoughts'],
    ['hero.intro', 'Introduction', 'textarea', 400],
    ['hero.primaryLabel', 'First button text (goes to Writings)', 'text', 40],
    ['hero.secondaryLabel', 'Second button text (goes to About)', 'text', 40],
    ['hero.photo', 'Photograph', 'photo', 0, 'Shown in the arched frame. The "Currently reading" card comes from your Bookshelf.']] },
  'home:featured': { doc: 'homePage', title: 'Featured writing', fields: [['featuredLabel', 'Section label', 'text', 60]],
    extra: () => [note('To choose WHICH writing is featured, open it and tick “Feature this writing on the homepage”. Without one, your newest writing is shown.'),
      h('div', { style: 'margin-top:1rem' }, button('Open your writings', { small: true, onClick: () => openPostsManager() }))] },
  'home:recent': { doc: 'homePage', title: 'Recent writings', fields: [['recent.eyebrow', 'Small label', 'text', 60], ['recent.heading', 'Heading', 'text', 80], ['recent.linkLabel', '"View all" link text', 'text', 40]],
    extra: () => [note('Your three newest published writings appear here automatically.')] },
  'home:photos': { doc: 'homePage', title: 'Photographs section', fields: [
    ['photos.eyebrow', 'Small label', 'text', 60], ['photos.heading', 'Heading', 'text', 80], ['photos.description', 'Description', 'textarea', 300],
    ['photos.items', 'Photographs (up to 5 — the first is shown large)', 'photos', 5]] },
  'home:quote': { doc: 'homePage', title: 'Quote', fields: [['quote.text', 'Quote (without quotation marks)', 'textarea', 400], ['quote.cite', 'Who said it', 'text', 120]] },
  'home:categories': { doc: 'homePage', title: 'Categories section', fields: [['categories.eyebrow', 'Small label', 'text', 60], ['categories.heading', 'Heading', 'text', 80]],
    extra: () => [h('div', { style: 'margin-top:1.25rem' }, button('Add, rename or delete categories', { small: true, onClick: () => openCategoriesManager() }))] },
  'home:about': { doc: 'homePage', title: 'About section', fields: [
    ['about.eyebrow', 'Small label', 'text', 80], ['about.statement', 'About line', 'textarea', 400, 'Wrap words in *asterisks* for rose italics.'],
    ['about.linkLabel', 'Link text (goes to About)', 'text', 40], ['about.photo', 'Portrait', 'photo']],
    extra: () => [note('The signature (— Fabiha) is set in Site settings.')] },
  'about:intro': { doc: 'aboutPage', title: 'About — introduction', fields: [
    ['intro.eyebrow', 'Small label', 'text', 60], ['intro.heading', 'Heading', 'text', 100],
    ['intro.statement', 'About line', 'textarea', 400, 'Wrap words in *asterisks* for rose italics.'],
    ['intro.bio', 'Biography', 'simpleText'], ['intro.primaryLabel', 'Button text (goes to Writings)', 'text', 40], ['intro.photo', 'Profile photograph', 'photo']] },
  'about:why': { doc: 'aboutPage', title: '“Why The Footnote”', fields: [['why.eyebrow', 'Small label', 'text', 60], ['why.heading', 'Heading', 'text', 120], ['why.text', 'Text', 'textarea', 800]] },
  'about:find': { doc: 'aboutPage', title: '“What you’ll find here”', fields: [['find.eyebrow', 'Small label', 'text', 60], ['find.heading', 'Heading', 'text', 80]],
    extra: () => [h('div', { style: 'margin-top:1.25rem' }, button('Add, rename or delete categories', { small: true, onClick: () => openCategoriesManager() }))] },
  'about:hello': { doc: 'aboutPage', title: '“Say hello”', fields: [['hello.heading', 'Heading', 'text', 60], ['hello.text', 'Text', 'textarea', 400], ['hello.emailLabel', 'Email button text', 'text', 40]],
    extra: () => [note('The email and Instagram buttons use the links in Site settings.'), h('div', { style: 'margin-top:1rem' }, button('Open Site settings', { small: true, onClick: () => openSectionEditor('site:footer') }))] },
  'site:footer': { doc: 'siteSettings', title: 'Site settings', fields: [
    ['email', 'Email address', 'email', 200], ['instagram', 'Instagram link', 'url', 300, 'Starting with https://'],
    ['goodreads', 'Goodreads link (optional)', 'url', 300, 'Starting with https:// — leave empty to hide it.'],
    ['signature', 'Signature (shown as — Fabiha)', 'text', 60],
    ['footerText', 'Footer description', 'textarea', 300],
    ['copyrightText', 'Copyright line (after © year The Footnote.)', 'text', 120],
    ['footerNote', 'Small footer note', 'text', 120],
    ['menuQuote.text', 'Quote in the phone menu', 'textarea', 300], ['menuQuote.cite', 'Who said it', 'text', 120]] },
  'site:writings': { doc: 'siteSettings', title: 'Writings page introduction', fields: [
    ['writings.eyebrow', 'Small label', 'text', 60], ['writings.heading', 'Heading', 'text', 80], ['writings.intro', 'Introduction', 'textarea', 400]] },
  'site:bookshelf': { doc: 'siteSettings', title: 'Bookshelf page introduction', fields: [
    ['bookshelf.eyebrow', 'Small label', 'text', 60], ['bookshelf.heading', 'Heading', 'text', 80], ['bookshelf.intro', 'Introduction', 'textarea', 400]] }
};

const pick = (obj, path) => path.split('.').reduce((v, k) => (v == null ? undefined : v[k]), obj);

/** The words currently shown on the page (so she edits exactly what she sees). */
function currentPageText(source, path) {
  const el = document.querySelector(`[data-bind="${source}:${path}"]`);
  if (!el) return '';
  // turn <em>…</em> back into *…* for "rich" text
  const clone = el.cloneNode(true);
  clone.querySelectorAll('em').forEach((em) => em.replaceWith('*' + em.textContent + '*'));
  return clone.textContent.replace(/\s+/g, ' ').trim();
}

function photosListField(label, values = [], max = 5) {
  const wrapEl = h('div', {});
  const fields = [];
  const addBtn = button('+ Add a photograph', { small: true });
  const renderBtn = () => { addBtn.hidden = fields.length >= max; };
  const add = (v) => {
    const f = photoField({ label: 'Photograph ' + (fields.length + 1), value: v });
    fields.push(f);
    wrapEl.append(f.el);
    renderBtn();
  };
  values.forEach(add);
  addBtn.addEventListener('click', () => add(null));
  renderBtn();
  return {
    el: h('div', { class: 'owner-field' }, h('span', { class: 'owner-label' }, label),
      note('Until a photo is added, the soft illustration stays in its place.'), wrapEl, h('div', { style: 'margin-top:0.75rem' }, addBtn)),
    getValue: () => fields.map((f) => f.getValue()).filter(Boolean),
    validate: () => fields.map((f) => f.validate()).filter(Boolean)
  };
}

export async function openSectionEditor(key) {
  const spec = SECTIONS[key];
  if (!spec) return toast('This part cannot be edited yet.', { error: true });
  const { doc } = await api.get(spec.doc);
  const source = spec.doc === 'siteSettings' ? 'site' : 'page';

  const controls = spec.fields.map(([path, label, kind, max, hint]) => {
    const saved = pick(doc || {}, path);
    let control;
    if (kind === 'photo') control = photoField({ label, value: saved, hint });
    else if (kind === 'photos') control = photosListField(label, saved || [], max);
    else if (kind === 'simpleText') {
      const rte = richTextEditor({ value: saved || [], mode: 'simple', small: true, placeholder: 'Write here…' });
      control = { el: h('div', { class: 'owner-field' }, h('span', { class: 'owner-label' }, label), rte.el), getValue: rte.getValue, validate: () => rte.validate() };
    } else {
      const value = saved !== undefined && saved !== null && saved !== '' ? saved : currentPageText(source, path);
      const f = textField({ label, value, max, hint, multiline: kind === 'textarea', rows: 3, type: kind === 'email' ? 'email' : kind === 'url' ? 'url' : 'text' });
      control = { el: f.el, getValue: f.get, validate: () => '' };
    }
    return { path, control };
  });

  /* Build the object to save. Whole top-level sections are sent so nothing is lost. */
  const getData = () => {
    const out = {};
    controls.forEach(({ path, control }) => {
      const [top, sub] = path.split('.');
      const v = control.getValue();
      if (sub) { out[top] = out[top] || {}; out[top][sub] = v; } else out[top] = v;
    });
    return out;
  };
  const savedJson = snapshot(getData());

  const panel = openPanel({
    title: spec.title,
    body: h('div', {}, controls.map((c) => c.control.el), spec.extra ? spec.extra() : null),
    isDirty: () => snapshot(getData()) !== savedJson,
    actions: [spacer(), button('Cancel', { onClick: () => panel.close() }), button('Save', { variant: 'primary', onClick: () => busy(panel, async () => {
      const problems = controls.flatMap(({ control }) => [].concat(control.validate() || [])).filter(Boolean);
      if (problems.length) return panel.showErrors('Please check these details:', problems);
      try {
        await api.save(spec.doc, getData());
        toast('Saved.');
        panel.forceClose();
        reloadSoon();
      } catch (error) { showProblem(panel, error); }
    }) })]
  });
}

export const SECTION_TITLES = Object.fromEntries(Object.entries(SECTIONS).map(([k, v]) => [k, v.title]));
