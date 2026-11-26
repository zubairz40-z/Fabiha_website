/* =========================================================
   Photo picker used everywhere a photograph can be added.
   Value shape: { asset: 'image-…', alt, caption, hotspot: {x,y}, url }
   ========================================================= */
import { h } from '../render.js';
import { uploadPhoto } from './image.js';
import { button, toast } from './ui.js';

const assetIdOf = (v) => (v && (typeof v.asset === 'string' ? v.asset : v.asset && v.asset._ref)) || null;
const previewUrl = (url) => (url ? url + (url.includes('?') ? '&' : '?') + 'w=900&fit=max&auto=format' : '');

/** Normalise any photo value (from Sanity or from an upload) */
export function normalisePhoto(v) {
  const asset = assetIdOf(v);
  if (!asset) return null;
  return {
    asset,
    url: v.url || '',
    alt: v.alt || '',
    caption: v.caption || '',
    hotspot: v.hotspot && typeof v.hotspot.x === 'number' ? { x: v.hotspot.x, y: v.hotspot.y } : null
  };
}

let uid = 0;

export function photoField({ label = 'Photograph', value = null, hint = '', withCaption = true, compact = false, onChange = () => {} } = {}) {
  const id = 'owner-photo-' + (++uid);
  let state = normalisePhoto(value);
  let uploading = false;

  const fileInput = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/heic,image/heif,image/*', hidden: true });
  const preview = h('div', { class: 'owner-photo__preview', title: 'Tap the photo to choose the part that should always stay in view' });
  const status = h('p', { class: 'owner-photo__status', 'aria-live': 'polite' });
  const altInput = h('input', { class: 'owner-input', id: id + '-alt', maxlength: '200', placeholder: 'e.g. A stack of poetry books beside a cup of tea' });
  const captionInput = h('input', { class: 'owner-input', id: id + '-cap', maxlength: '200', placeholder: 'Optional' });
  const uploadBtn = button('Upload photo', { small: true, variant: 'primary', onClick: () => fileInput.click() });
  const removeBtn = button('Remove', { small: true, variant: 'danger' });

  const details = h('div', { class: 'owner-row' + (compact ? '' : ' owner-row--2'), style: 'margin-top:0.85rem' },
    h('div', {},
      h('label', { class: 'owner-label', for: id + '-alt' }, 'Description (for screen readers)'),
      altInput),
    withCaption ? h('div', {},
      h('label', { class: 'owner-label', for: id + '-cap' }, 'Caption'),
      captionInput) : null
  );

  function render() {
    if (state) {
      const img = h('img', { src: previewUrl(state.url), alt: '' });
      const dot = h('span', { class: 'owner-photo__dot', hidden: !state.hotspot });
      if (state.hotspot) { dot.style.left = state.hotspot.x * 100 + '%'; dot.style.top = state.hotspot.y * 100 + '%'; }
      preview.replaceChildren(img, dot);
      preview.style.cursor = 'crosshair';
      uploadBtn.textContent = 'Replace photo';
      removeBtn.hidden = false;
      details.hidden = false;
      altInput.value = state.alt;
      captionInput.value = state.caption;
    } else {
      preview.replaceChildren(h('p', { class: 'owner-photo__empty' }, 'No photograph yet.'));
      preview.style.cursor = 'default';
      uploadBtn.textContent = 'Upload photo';
      removeBtn.hidden = true;
      details.hidden = true;
    }
  }

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files && fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    uploading = true;
    uploadBtn.disabled = true;
    try {
      const result = await uploadPhoto(file, (msg) => { status.textContent = msg; });
      state = { asset: result.asset, url: result.url, alt: state ? state.alt : '', caption: state ? state.caption : '', hotspot: null };
      status.textContent = 'Photo uploaded. Now add a short description below.';
      render();
      altInput.focus();
      onChange();
    } catch (error) {
      status.textContent = '';
      toast(error.message || 'The photo could not be uploaded.', { error: true, ms: 6000 });
    } finally {
      uploading = false;
      uploadBtn.disabled = false;
    }
  });

  removeBtn.addEventListener('click', () => {
    state = null;
    status.textContent = 'Photo removed (the change is kept when you save).';
    render();
    onChange();
  });

  // Tap/click the photo to set the focus point ("hotspot")
  preview.addEventListener('click', (e) => {
    if (!state) return;
    const img = preview.querySelector('img');
    if (!img) return;
    const box = img.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width;
    const y = (e.clientY - box.top) / box.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) return;
    state.hotspot = { x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000 };
    status.textContent = 'Focus point set — this part stays in view when the photo is cropped.';
    render();
    onChange();
  });

  altInput.addEventListener('input', () => { if (state) state.alt = altInput.value; onChange(); });
  captionInput.addEventListener('input', () => { if (state) state.caption = captionInput.value; onChange(); });

  const el = h('div', { class: 'owner-field' },
    label ? h('span', { class: 'owner-label' }, label) : null,
    h('div', { class: 'owner-photo' },
      preview,
      h('div', { class: 'owner-photo__actions' }, uploadBtn, removeBtn),
      status,
      details),
    hint ? h('p', { class: 'owner-hint' }, hint) : null,
    fileInput
  );
  render();

  return {
    el,
    isUploading: () => uploading,
    getValue: () => (state ? { asset: state.asset, alt: state.alt.trim(), caption: state.caption.trim(), hotspot: state.hotspot || undefined, url: state.url } : null),
    /** returns an error message, or '' */
    validate: () => (uploading ? 'Please wait until the photo has finished uploading.' : state && !state.alt.trim() ? `${label || 'Photo'}: please add a short description.` : '')
  };
}
