/* =========================================================
   The writing editor.

   mode "full":   paragraphs, headings, quotes, bullet lists,
                  bold/italic/links, photos, photos side by side, poems
   mode "simple": paragraphs with bold/italic/links (bio, reviews)

   It reads and writes Sanity's "Portable Text" format directly.
   Pasted content is always turned into plain text, so nothing
   strange can sneak in from Word or web pages.
   ========================================================= */
import { h } from '../render.js';
import { photoField, normalisePhoto } from './photo-field.js';
import { button } from './ui.js';

const randomKey = () => Math.random().toString(36).slice(2, 12);
// While the editor's value is being read, keys are numbered so the same text always
// produces the same value (lets the panel tell whether anything really changed).
let key = randomKey;
const thumb = (url) => (url ? url + (url.includes('?') ? '&' : '?') + 'w=240&h=240&fit=crop&auto=format' : '');

/* ---------- Portable Text  ->  editor HTML ---------- */

function spansToNodes(block) {
  const links = {};
  (block.markDefs || []).forEach((d) => { if (d._type === 'link') links[d._key] = d.href; });
  const nodes = [];
  (block.children || []).forEach((span) => {
    const parts = String(span.text || '').split('\n');
    let node = document.createDocumentFragment();
    parts.forEach((part, i) => {
      if (i) node.append(document.createElement('br'));
      node.append(document.createTextNode(part));
    });
    const marks = span.marks || [];
    if (marks.includes('strong')) node = h('strong', {}, node);
    if (marks.includes('em')) node = h('em', {}, node);
    const linkKey = marks.find((m) => links[m]);
    if (linkKey) node = h('a', { href: links[linkKey] }, node);
    nodes.push(node);
  });
  return nodes;
}

/* ---------- editor HTML  ->  Portable Text ---------- */

const BLOCK_TAGS = new Set(['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'BLOCKQUOTE', 'UL', 'OL', 'LI', 'PRE']);

function inlineSpans(node, marks = [], out = { spans: [], markDefs: [] }) {
  node.childNodes.forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) {
      const text = child.nodeValue.replace(/ /g, ' ').replace(/\s*\n\s*/g, ' ');
      if (text) out.spans.push({ text, marks: [...marks] });
      return;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) return;
    const tag = child.tagName;
    if (tag === 'BR') { out.spans.push({ text: '\n', marks: [...marks] }); return; }
    if (child.classList.contains('owner-embed')) return;
    let next = marks;
    if (tag === 'B' || tag === 'STRONG' || (child.style && Number(child.style.fontWeight) >= 600)) next = [...next, 'strong'];
    if (tag === 'I' || tag === 'EM' || (child.style && child.style.fontStyle === 'italic')) next = [...next, 'em'];
    if (tag === 'A' && child.getAttribute('href')) {
      const k = 'l' + key();
      out.markDefs.push({ _type: 'link', _key: k, href: child.getAttribute('href') });
      next = [...next, k];
    }
    inlineSpans(child, next, out);
  });
  return out;
}

function makeBlock(el, style, listItem) {
  const { spans, markDefs } = inlineSpans(el);
  // merge neighbouring spans that share the same formatting; trim a trailing line break
  const merged = [];
  spans.forEach((s) => {
    const uniq = [...new Set(s.marks)].sort();
    const last = merged[merged.length - 1];
    if (last && last.marks.join() === uniq.join()) last.text += s.text;
    else merged.push({ text: s.text, marks: uniq });
  });
  while (merged.length && /^\n*$/.test(merged[merged.length - 1].text)) merged.pop();
  if (merged.length) merged[merged.length - 1].text = merged[merged.length - 1].text.replace(/\n+$/, '');
  if (!merged.some((s) => s.text.trim())) return null; // skip empty lines
  const usedLinks = new Set(merged.flatMap((s) => s.marks));
  const block = {
    _type: 'block',
    _key: key(),
    style,
    markDefs: markDefs.filter((d) => usedLinks.has(d._key)),
    children: merged.map((s) => ({ _type: 'span', _key: key(), text: s.text, marks: s.marks.map((m) => (m.startsWith('l') && m.length > 6 ? m : m)) }))
  };
  if (listItem) { block.listItem = 'bullet'; block.level = 1; }
  return block;
}

/* ---------- the editor ---------- */

export function richTextEditor({ value = [], mode = 'full', placeholder = 'Start writing…', small = false, onChange = () => {} } = {}) {
  const full = mode === 'full';
  const embeds = new WeakMap(); // card element -> { getValue(), validate() }
  const area = h('div', {
    class: 'owner-rte__area' + (small ? ' owner-rte__area--small' : ''),
    contenteditable: 'true',
    role: 'textbox',
    'aria-multiline': 'true',
    'aria-label': placeholder,
    'data-placeholder': placeholder,
    spellcheck: 'true'
  });

  /* ----- embedded cards (photo / gallery / poem) ----- */

  function card(label, content, item) {
    const remove = button('Remove', { small: true, variant: 'danger' });
    const up = button('↑', { small: true });
    const down = button('↓', { small: true });
    up.setAttribute('aria-label', 'Move up');
    down.setAttribute('aria-label', 'Move down');
    const el = h('div', { class: 'owner-embed', contenteditable: 'false', 'data-type': item._type },
      h('div', { class: 'owner-embed__head' },
        h('span', { class: 'owner-embed__label' }, label),
        h('span', { class: 'flex gap-1' }, up, down, remove)),
      content);
    remove.addEventListener('click', () => { el.remove(); ensureParagraph(); onChange(); });
    up.addEventListener('click', () => { if (el.previousElementSibling) el.previousElementSibling.before(el); onChange(); });
    down.addEventListener('click', () => { if (el.nextElementSibling) el.nextElementSibling.after(el); onChange(); });
    return el;
  }

  function photoCard(item = {}) {
    const myKey = item._key || randomKey();
    const field = photoField({ label: '', value: item.asset ? item : null, compact: true, onChange });
    const el = card('Photo', field.el, { _type: 'photo' });
    embeds.set(el, {
      getValue: () => { const v = field.getValue(); return v ? { _type: 'photo', _key: myKey, ...v } : null; },
      validate: () => field.validate() || (field.getValue() ? '' : 'A photo card is empty — upload a photo or remove the card.')
    });
    return el;
  }

  function galleryCard(item = { images: [] }) {
    const myKey = item._key || randomKey();
    const fields = [];
    const list = h('div', { class: 'grid gap-3' });
    const addBtn = button('+ Add another photo', { small: true });
    const addField = (img) => {
      if (fields.length >= 3) return;
      const f = photoField({ label: 'Photo ' + (fields.length + 1), value: img && img.asset ? img : null, compact: true, onChange });
      fields.push(f);
      list.append(f.el);
      addBtn.hidden = fields.length >= 3;
    };
    (item.images && item.images.length ? item.images : [null, null]).forEach(addField);
    addBtn.addEventListener('click', () => { addField(null); onChange(); });
    const el = card('Photos side by side (2–3)', h('div', {}, list, addBtn), { _type: 'gallery' });
    embeds.set(el, {
      getValue: () => {
        const images = fields.map((f) => f.getValue()).filter(Boolean).map((v, i) => ({ _key: myKey + 'i' + i, ...v }));
        return images.length ? { _type: 'gallery', _key: myKey, images } : null;
      },
      validate: () => {
        const err = fields.map((f) => f.validate()).find(Boolean);
        if (err) return err;
        const n = fields.filter((f) => f.getValue()).length;
        return n < 2 ? 'Photos side by side need at least 2 photos.' : '';
      }
    });
    return el;
  }

  function poemCard(item = {}) {
    const myKey = item._key || randomKey();
    const textarea = h('textarea', { placeholder: 'Each line on its own line.\nLeave an empty line between stanzas.', 'aria-label': 'Poem' });
    textarea.value = item.text || '';
    textarea.addEventListener('input', onChange);
    const el = card('Poem — line breaks are kept exactly', textarea, { _type: 'poem' });
    embeds.set(el, {
      getValue: () => (textarea.value.trim() ? { _type: 'poem', _key: myKey, text: textarea.value.replace(/\s+$/, '') } : null),
      validate: () => ''
    });
    setTimeout(() => { if (!item.text) textarea.focus(); }, 0);
    return el;
  }

  /* ----- load value ----- */

  function load(blocks) {
    area.replaceChildren();
    let list = null;
    (blocks || []).forEach((b) => {
      if (b._type === 'block') {
        if (full && b.listItem) {
          if (!list) { list = h('ul'); area.append(list); }
          list.append(h('li', {}, spansToNodes(b)));
          return;
        }
        list = null;
        const tag = full && b.style === 'h2' ? 'h2' : full && b.style === 'blockquote' ? 'blockquote' : 'p';
        area.append(h(tag, {}, spansToNodes(b)));
      } else if (full) {
        list = null;
        if (b._type === 'photo') area.append(photoCard(normalisePhoto(b) ? { ...normalisePhoto(b), _key: b._key } : {}));
        if (b._type === 'gallery') area.append(galleryCard({ _key: b._key, images: (b.images || []).map(normalisePhoto) }));
        if (b._type === 'poem') area.append(poemCard(b));
      }
    });
    ensureParagraph();
  }

  function ensureParagraph() {
    const last = area.lastElementChild;
    if (!last || last.classList.contains('owner-embed')) area.append(h('p', {}, h('br')));
  }

  /* ----- read value ----- */

  function getValue() {
    let n = 0;
    key = () => 'k' + (n++).toString(36);
    try { return readValue(); } finally { key = randomKey; }
  }

  function readValue() {
    const out = [];
    const walk = (container) => {
      let loose = null; // text typed outside any paragraph
      const flushLoose = () => { if (loose) { const b = makeBlock(loose, 'normal'); if (b) out.push(b); loose = null; } };
      container.childNodes.forEach((node) => {
        if (node.nodeType === Node.ELEMENT_NODE && node.classList.contains('owner-embed')) {
          flushLoose();
          const embed = embeds.get(node);
          const v = embed && embed.getValue();
          if (v) out.push(v);
          return;
        }
        if (node.nodeType === Node.ELEMENT_NODE && BLOCK_TAGS.has(node.tagName)) {
          flushLoose();
          const tag = node.tagName;
          const hasInnerBlocks = [...node.children].some((c) => BLOCK_TAGS.has(c.tagName) || c.classList.contains('owner-embed'));
          if (tag === 'UL' || tag === 'OL') {
            node.querySelectorAll(':scope > li').forEach((li) => { const b = makeBlock(li, 'normal', full); if (b) out.push(b); });
          } else if (hasInnerBlocks && tag !== 'BLOCKQUOTE') {
            walk(node);
          } else {
            const style = !full ? 'normal' : /^H[1-4]$/.test(tag) ? 'h2' : tag === 'BLOCKQUOTE' ? 'blockquote' : 'normal';
            const b = makeBlock(node, style);
            if (b) out.push(b);
          }
          return;
        }
        if (!loose) loose = document.createElement('p');
        loose.append(node.cloneNode(true));
      });
      flushLoose();
    };
    walk(area);
    return out;
  }

  function validate() {
    return [...area.querySelectorAll('.owner-embed')].map((el) => embeds.get(el) && embeds.get(el).validate()).filter(Boolean);
  }

  /* ----- toolbar ----- */

  const exec = (cmd, arg = null) => { area.focus(); document.execCommand(cmd, false, arg); onChange(); updateState(); };
  const currentBlock = () => {
    const sel = window.getSelection();
    if (!sel.rangeCount || !area.contains(sel.anchorNode)) return null;
    let node = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
    while (node && node.parentElement !== area) node = node.parentElement;
    return node;
  };
  const toggleBlock = (tag) => {
    const block = currentBlock();
    const isTag = block && block.tagName === tag.toUpperCase();
    exec('formatBlock', isTag ? '<p>' : '<' + tag + '>');
  };
  const insertCard = (makeCard) => {
    const cardEl = makeCard();
    const block = currentBlock();
    if (block) block.after(cardEl); else area.append(cardEl);
    if (!cardEl.nextElementSibling) cardEl.after(h('p', {}, h('br')));
    onChange();
    cardEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  const addLink = () => {
    const sel = window.getSelection();
    if (!sel.rangeCount || sel.isCollapsed || !area.contains(sel.anchorNode)) {
      window.alert('First select the words that should become a link.');
      return;
    }
    const range = sel.getRangeAt(0);
    const existing = (sel.anchorNode.parentElement || {}).closest ? sel.anchorNode.parentElement.closest('a') : null;
    if (existing) { exec('unlink'); return; }
    const href = (window.prompt('Link address (https://… or an email address):', 'https://') || '').trim();
    if (!href || href === 'https://') return;
    const finalHref = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(href) ? 'mailto:' + href : href;
    if (!/^(https?:\/\/|mailto:)/i.test(finalHref)) { window.alert('Links must start with https:// (or be an email address).'); return; }
    sel.removeAllRanges();
    sel.addRange(range);
    exec('createLink', finalHref);
  };

  const tools = [];
  const tool = (label, title, action, state) => {
    const b = h('button', { type: 'button', class: 'owner-rte__tool', title, 'aria-label': title }, label);
    b.addEventListener('mousedown', (e) => e.preventDefault()); // keep the text selection
    b.addEventListener('click', action);
    tools.push({ b, state });
    return b;
  };
  const sep = () => h('span', { class: 'owner-rte__sep', 'aria-hidden': 'true' });

  const toolbar = h('div', { class: 'owner-rte__toolbar', role: 'toolbar', 'aria-label': 'Formatting' },
    tool(h('strong', {}, 'B'), 'Bold', () => exec('bold'), () => document.queryCommandState('bold')),
    tool(h('em', { class: 'font-serif' }, 'I'), 'Italic', () => exec('italic'), () => document.queryCommandState('italic')),
    tool('Link', 'Add or remove a link', addLink),
    full ? [
      sep(),
      tool('Heading', 'Small heading', () => toggleBlock('h2'), () => (currentBlock() || {}).tagName === 'H2'),
      tool('“ Quote', 'Quote', () => toggleBlock('blockquote'), () => (currentBlock() || {}).tagName === 'BLOCKQUOTE'),
      tool('• List', 'Bullet list', () => exec('insertUnorderedList'), () => document.queryCommandState('insertUnorderedList')),
      sep(),
      tool('+ Photo', 'Add a photo here', () => insertCard(() => photoCard())),
      tool('+ Photos side by side', 'Add 2–3 photos side by side', () => insertCard(() => galleryCard())),
      tool('+ Poem', 'Add a poem (keeps line breaks)', () => insertCard(() => poemCard()))
    ] : null
  );

  function updateState() {
    tools.forEach(({ b, state }) => { if (state) b.setAttribute('aria-pressed', String(Boolean(state()))); });
  }
  document.addEventListener('selectionchange', () => { if (area.contains(document.activeElement) || document.activeElement === area) updateState(); });

  /* ----- behaviour ----- */

  area.addEventListener('focus', () => {
    try {
      document.execCommand('defaultParagraphSeparator', false, 'p');
      document.execCommand('styleWithCSS', false, false);
    } catch { /* older browsers */ }
  });
  area.addEventListener('input', onChange);
  // Paste: plain text only. Blank lines become new paragraphs.
  area.addEventListener('paste', (e) => {
    if (e.target.closest && e.target.closest('.owner-embed')) return; // pasting into a poem box etc.
    e.preventDefault();
    const text = (e.clipboardData || window.clipboardData).getData('text/plain');
    if (!text) return;
    const paragraphs = text.replace(/\r\n?/g, '\n').split(/\n{2,}/);
    if (paragraphs.length === 1) { document.execCommand('insertText', false, paragraphs[0]); return; }
    const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
    document.execCommand('insertHTML', false, paragraphs.map((p) => '<p>' + esc(p) + '</p>').join(''));
  });
  // Drop: ignore dragged-in files/HTML (photos are added with the buttons)
  area.addEventListener('drop', (e) => { if (!(e.target.closest && e.target.closest('.owner-embed'))) e.preventDefault(); });

  load(value);

  const el = h('div', { class: 'owner-rte' }, toolbar, area);
  return { el, getValue, validate, isUploading: () => [...area.querySelectorAll('.owner-photo__actions button[disabled]')].length > 0 };
}
