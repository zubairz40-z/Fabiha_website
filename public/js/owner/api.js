/* =========================================================
   Talking to the secure /api (Netlify Functions).
   No secrets here: the server decides what is allowed.
   ========================================================= */

export class ApiError extends Error {
  constructor(message, { status = 0, errors = [] } = {}) {
    super(message);
    this.status = status;
    this.errors = errors; // list of field problems from the server
  }
}

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch('/api/' + path, { credentials: 'same-origin', cache: 'no-store', ...options });
  } catch {
    throw new ApiError('Could not reach the website server. Check your internet connection and try again.');
  }
  let data = {};
  try { data = await response.json(); } catch { /* not JSON */ }
  if (!response.ok || data.ok === false) {
    const message = data.error || (response.status === 401
      ? 'You are no longer signed in as the owner. Please sign in again.'
      : 'Something went wrong (' + response.status + ').');
    throw new ApiError(message, { status: response.status, errors: data.errors || [] });
  }
  return data;
}

const post = (path, body) => request(path, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body)
});

export const api = {
  session: () => request('session'),
  /** read one item (drafts included) or a list: get('post'), get('post', { id }), get('homePage') */
  get: (type, params = {}) => request('content?' + new URLSearchParams({ type, ...params })),
  save: (type, data, id) => post('save', { type, data, id }),
  publish: (id) => post('publish', { id }),
  unpublish: (id) => post('unpublish', { id }),
  remove: (type, id) => post('delete', { type, id }),
  /** upload a (already shrunk) photo Blob; returns { asset, url, width, height } */
  uploadImage: (blob, filename = 'photo.jpg') => request('upload-image', {
    method: 'POST',
    headers: { 'content-type': blob.type, 'x-filename': filename },
    body: blob
  })
};
