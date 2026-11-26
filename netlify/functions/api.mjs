/* =========================================================
   /api/*  — the ONLY way content can be changed.

   POST /api/login                    sign in with the owner password (sets the session cookie)
   POST /api/logout                   sign out
   GET  /api/session                 is this browser signed in as the owner?
   GET  /api/content?type=…[&id|slug] read content incl. drafts (owner)
   POST /api/save                     save a draft / save a book, category or page section
   POST /api/publish                  publish a writing's draft
   POST /api/unpublish                take a writing off the site (keeps it as a draft)
   POST /api/delete                   delete a writing, book or category
   POST /api/upload-image             upload a photograph

   Every request (except login/session) must come from the signed-in
   owner (see ../lib/auth.mjs). Every change must also come from a
   page on this same site. All input is checked in validate.mjs.
   ========================================================= */
import { getOwner, isSameOrigin } from '../lib/auth.mjs';
import { authConfig, verifyPassword, createSessionToken, sessionCookies, clearedCookies, SESSION_HOURS } from '../lib/session.mjs';
import { clientKey, checkLock, recordFailure, clearFailures } from '../lib/guard.mjs';
import { sanity, ConfigError } from '../lib/sanity.mjs';
import {
  ValidationError, cleanPost, cleanBook, cleanCategory, cleanSingleton,
  SINGLETONS, isValidId, newId
} from '../lib/validate.mjs';

export const config = { path: '/api/*' };

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB (photos are shrunk in the browser first)

/* ---------- responses ---------- */

function json(status, body, cookies = []) {
  const headers = new Headers({
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'content-security-policy': "default-src 'none'; frame-ancestors 'none'"
  });
  cookies.forEach((c) => headers.append('set-cookie', c));
  return new Response(JSON.stringify(body), { status, headers });
}
const fail = (status, message, extra = {}) => json(status, { ok: false, error: message, ...extra });

/* ---------- reading (owner, includes drafts) ---------- */

const PHOTO = `{ ..., "url": asset->url, "size": asset->metadata.dimensions }`;
const POST_FIELDS = `{
  ..., coverImage${PHOTO},
  body[]{ ..., _type == "photo" => ${PHOTO}, _type == "gallery" => { ..., images[]${PHOTO} } }
}`;
const BOOK_FIELDS = `{ ..., cover${PHOTO} }`;
const SINGLETON_FIELDS = {
  homePage: `{ ..., hero{ ..., photo${PHOTO} }, photos{ ..., items[]${PHOTO} }, about{ ..., photo${PHOTO} } }`,
  aboutPage: `{ ..., intro{ ..., photo${PHOTO} } }`,
  siteSettings: `{ ... }`
};

const baseId = (id) => id.replace(/^drafts\./, '');

/** Draft if there is one, otherwise the published version — plus which versions exist. */
async function readDoc(client, type, id) {
  const docs = await client.fetch(
    `*[_type == $type && _id in [$id, "drafts." + $id]] ${type === 'post' ? POST_FIELDS : type === 'book' ? BOOK_FIELDS : '{...}'}`,
    { type, id }
  );
  const draft = docs.find((d) => d._id.startsWith('drafts.'));
  const published = docs.find((d) => !d._id.startsWith('drafts.'));
  const doc = draft || published;
  if (!doc) return null;
  // "_status" (not "status") so it can never clash with a field such as a book's shelf
  return { ...doc, _id: id, _status: { draft: Boolean(draft), published: Boolean(published) } };
}

async function handleContent(client, params) {
  const type = params.get('type');
  const id = params.get('id');
  const slug = params.get('slug');

  if (SINGLETONS.includes(type)) {
    const doc = await client.fetch(`*[_id == $id][0] ${SINGLETON_FIELDS[type]}`, { id: type });
    return json(200, { ok: true, doc: doc || null });
  }

  if (type === 'post' && slug) {
    // Preview: the page-ready version of a writing (draft preferred)
    const doc = await client.fetch(
      `*[_type == "post" && slug.current == $slug] | order(_updatedAt desc)[0]{
        "id": _id, "slug": slug.current, title, "date": publishedAt,
        "category": category->slug.current, featured, excerpt,
        "cover": coverImage{ alt, caption, hotspot, "url": asset->url, "size": asset->metadata.dimensions },
        body[]{ ..., _type == "photo" => { alt, caption, hotspot, "url": asset->url, "size": asset->metadata.dimensions },
                     _type == "gallery" => { ..., images[]{ alt, caption, hotspot, "url": asset->url, "size": asset->metadata.dimensions } } }
      }`,
      { slug },
      { perspective: 'drafts' }
    );
    return doc ? json(200, { ok: true, doc: { ...doc, id: baseId(doc.id) } }) : fail(404, 'No writing with that web address.');
  }

  if (['post', 'book'].includes(type) && id) {
    if (!isValidId(id)) return fail(400, 'Not a valid ID.');
    const doc = await readDoc(client, type, id);
    return doc ? json(200, { ok: true, doc }) : fail(404, 'Not found.');
  }

  if (type === 'post') {
    // List for "Manage writings": every writing with its status
    const rows = await client.fetch(`*[_type == "post"]{ _id, _updatedAt, title, "slug": slug.current, publishedAt, "category": category->title, featured }`);
    const byId = new Map();
    for (const row of rows) {
      const key = baseId(row._id);
      const entry = byId.get(key) || { id: key, draft: false, published: false };
      if (row._id.startsWith('drafts.')) Object.assign(entry, row, { draft: true, id: key });
      else { entry.published = true; if (!entry.draft) Object.assign(entry, row, { id: key, published: true }); }
      byId.set(key, entry);
    }
    const list = [...byId.values()]
      .map(({ _id, ...rest }) => rest)
      .sort((a, b) => String(b._updatedAt).localeCompare(String(a._updatedAt)));
    return json(200, { ok: true, list });
  }

  if (type === 'book') {
    const list = await client.fetch(`*[_type == "book" && !(_id in path("drafts.**"))] | order(coalesce(order, 999) asc, title asc){ "id": _id, title, author, status }`);
    return json(200, { ok: true, list });
  }

  if (type === 'category') {
    const list = await client.fetch(
      `*[_type == "category" && !(_id in path("drafts.**"))] | order(coalesce(order, 999) asc, title asc){
        "id": _id, title, "slug": slug.current, description, order,
        "uses": count(*[_type == "post" && references(^._id)])
      }`
    );
    return json(200, { ok: true, list });
  }

  return fail(400, 'Unknown content type.');
}

/* ---------- saving ---------- */

async function slugTaken(client, type, slug, id) {
  const clash = await client.fetch(
    `count(*[_type == $type && slug.current == $slug && !(_id in [$id, "drafts." + $id])])`,
    { type, slug, id }
  );
  return clash > 0;
}

async function handleSave(client, body) {
  const { type, data } = body || {};
  if (!data || typeof data !== 'object') return fail(400, 'Nothing to save.');

  if (SINGLETONS.includes(type)) {
    const { set, unset } = cleanSingleton(type, data);
    let patch = client.patch(type).set(set);
    if (unset.length) patch = patch.unset(unset);
    await client.transaction().createIfNotExists({ _id: type, _type: type }).patch(patch).commit();
    return json(200, { ok: true, id: type });
  }

  const id = body.id ? String(body.id) : newId();
  if (!isValidId(id)) return fail(400, 'Not a valid ID.');

  if (type === 'post') {
    const doc = cleanPost(data);
    if (doc.slug && await slugTaken(client, 'post', doc.slug.current, id)) {
      return fail(422, 'Another writing already uses this web address name. Please choose a different one.');
    }
    // Writings are always saved as a private DRAFT; "Publish" makes them public.
    await client.createOrReplace({ ...doc, _id: 'drafts.' + id });
    return json(200, { ok: true, id, status: 'draft' });
  }

  if (type === 'book') {
    const doc = cleanBook(data);
    await client.createOrReplace({ ...doc, _id: id });
    return json(200, { ok: true, id });
  }

  if (type === 'category') {
    const doc = cleanCategory(data);
    if (await slugTaken(client, 'category', doc.slug.current, id)) {
      return fail(422, 'Another category already uses this web address name.');
    }
    await client.createOrReplace({ ...doc, _id: id });
    return json(200, { ok: true, id });
  }

  return fail(400, 'Unknown content type.');
}

/* ---------- publishing ---------- */

async function handlePublish(client, { id }) {
  if (!isValidId(id)) return fail(400, 'Not a valid ID.');
  const draft = await client.getDocument('drafts.' + id);
  if (!draft) return fail(404, 'There is no unpublished draft to publish.');

  // Publishing needs every required field
  const doc = cleanPost(draft, { forPublish: true });
  if (await slugTaken(client, 'post', doc.slug.current, id)) {
    return fail(422, 'Another writing already uses this web address name.');
  }
  const exists = await client.fetch(`count(*[_id == $cat && _type == "category"])`, { cat: doc.category._ref });
  if (!exists) return fail(422, 'The chosen category no longer exists. Please pick another one.');

  let tx = client.transaction().createOrReplace({ ...doc, _id: id }).delete('drafts.' + id);
  if (doc.featured) {
    // Only one writing is featured on the homepage at a time
    const others = await client.fetch(`*[_type == "post" && featured == true && !(_id in [$id, "drafts." + $id])]._id`, { id });
    others.forEach((otherId) => { tx = tx.patch(otherId, (p) => p.set({ featured: false })); });
  }
  await tx.commit();
  return json(200, { ok: true, id, status: 'published' });
}

async function handleUnpublish(client, { id }) {
  if (!isValidId(id)) return fail(400, 'Not a valid ID.');
  const published = await client.getDocument(id);
  if (!published) return fail(404, 'This writing is not published.');
  const draft = await client.getDocument('drafts.' + id);
  const { _id, _rev, _createdAt, _updatedAt, ...content } = published;
  let tx = client.transaction();
  if (!draft) tx = tx.create({ ...content, _id: 'drafts.' + id }); // keep the words as a draft
  await tx.delete(id).commit();
  return json(200, { ok: true, id, status: 'draft' });
}

async function handleDelete(client, { type, id }) {
  if (!['post', 'book', 'category'].includes(type)) return fail(400, 'This cannot be deleted.');
  if (!isValidId(id)) return fail(400, 'Not a valid ID.');
  if (type === 'category') {
    const uses = await client.fetch(`count(*[_type == "post" && references($id)])`, { id });
    if (uses > 0) {
      return fail(409, `This category is used by ${uses} writing${uses === 1 ? '' : 's'}. Move ${uses === 1 ? 'it' : 'them'} to another category first.`);
    }
  }
  await client.transaction().delete(id).delete('drafts.' + id).commit();
  return json(200, { ok: true, id, deleted: true });
}

/* ---------- photographs ---------- */

function sniffImage(bytes) {
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  if (bytes.length > 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return 'image/webp';
  return null;
}

async function handleUpload(client, request) {
  const declared = (request.headers.get('content-type') || '').split(';')[0].trim();
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(declared)) {
    return fail(415, 'Please choose a JPEG, PNG or WebP photo.');
  }
  const length = Number(request.headers.get('content-length') || 0);
  if (length > MAX_IMAGE_BYTES) return fail(413, 'This photo is too large (over 5 MB).');

  const bytes = new Uint8Array(await request.arrayBuffer());
  if (!bytes.length) return fail(400, 'The photo was empty.');
  if (bytes.length > MAX_IMAGE_BYTES) return fail(413, 'This photo is too large (over 5 MB).');
  const actual = sniffImage(bytes);
  if (!actual) return fail(415, 'This file is not a JPEG, PNG or WebP photo.');

  const rawName = (request.headers.get('x-filename') || 'photo').replace(/[^\w.-]+/g, '-').slice(0, 80);
  const asset = await client.assets.upload('image', Buffer.from(bytes), { filename: rawName, contentType: actual });
  return json(200, {
    ok: true,
    asset: asset._id,
    url: asset.url,
    width: asset.metadata && asset.metadata.dimensions && asset.metadata.dimensions.width,
    height: asset.metadata && asset.metadata.dimensions && asset.metadata.dimensions.height
  });
}

/* ---------- signing in and out ---------- */

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const minutes = (ms) => Math.max(1, Math.ceil(ms / 60000));

async function handleLogin(request, context) {
  const cfg = authConfig();
  if (!cfg.ok) return fail(503, 'Sign-in has not been set up yet. ' + cfg.problem);

  const key = clientKey(context && context.ip, cfg.secret);
  const lock = await checkLock(key);
  if (lock.locked) {
    return fail(429, `Too many incorrect attempts. Please wait ${minutes(lock.retryAfterMs)} minute${minutes(lock.retryAfterMs) === 1 ? '' : 's'} and try again.`,
      { retryAfterMinutes: minutes(lock.retryAfterMs) });
  }

  let body = {};
  try { body = await request.json(); } catch { /* treated as empty */ }
  const good = await verifyPassword(body && body.password, cfg.parsed);
  if (!good) {
    const { lockedNow } = await recordFailure(key);
    await wait(400 + Math.floor(Math.random() * 300)); // slows down guessing
    return lockedNow
      ? fail(429, 'Too many incorrect attempts. Please wait 15 minutes and try again.', { retryAfterMinutes: 15 })
      : fail(401, 'That password is not right. Please try again.');
  }

  await clearFailures(key);
  const { token, expiresAt } = createSessionToken(cfg);
  return json(200, { ok: true, owner: true, expiresAt, hours: SESSION_HOURS }, sessionCookies(request, token));
}

/* ---------- router ---------- */

export default async function handler(request, context) {
  const route = new URL(request.url).pathname.replace(/^\/api\/?/, '').replace(/\/$/, '');
  const owner = getOwner(request);

  if (route === 'session') {
    if (request.method !== 'GET') return fail(405, 'Method not allowed.');
    return json(200, { ok: true, owner: owner.owner, mode: owner.mode, configured: owner.mode !== 'not-configured', expiresAt: owner.expiresAt || null });
  }

  if (route === 'login' || route === 'logout') {
    if (request.method !== 'POST') return fail(405, 'Method not allowed.');
    if (!isSameOrigin(request)) return fail(403, 'This request did not come from this website.');
    if (route === 'logout') return json(200, { ok: true, owner: false }, clearedCookies(request));
    try {
      return await handleLogin(request, context);
    } catch (error) {
      console.error('[api] login', error);
      return fail(500, 'Sign-in failed because of a server problem. Please try again.');
    }
  }

  // Everything else is for the owner only — checked here, on the server, every time.
  if (!owner.owner) return fail(401, 'Owner access is required.');

  const isWrite = request.method !== 'GET';
  if (isWrite && !isSameOrigin(request)) return fail(403, 'This request did not come from this website.');

  try {
    const client = sanity();
    if (route === 'content' && request.method === 'GET') return await handleContent(client, new URL(request.url).searchParams);
    if (request.method !== 'POST') return fail(405, 'Method not allowed.');
    if (route === 'upload-image') return await handleUpload(client, request);

    let body;
    try { body = await request.json(); } catch { return fail(400, 'The request was not valid.'); }
    if (route === 'save') return await handleSave(client, body);
    if (route === 'publish') return await handlePublish(client, body || {});
    if (route === 'unpublish') return await handleUnpublish(client, body || {});
    if (route === 'delete') return await handleDelete(client, body || {});
    return fail(404, 'Unknown request.');
  } catch (error) {
    if (error instanceof ValidationError) return fail(422, 'Please check the highlighted details.', { errors: error.errors });
    if (error instanceof ConfigError) return fail(503, error.message);
    console.error('[api]', route, error);
    const message = error && error.statusCode === 403
      ? 'Sanity refused the change — the write token may not have Editor permission.'
      : 'Something went wrong while saving. Please try again.';
    return fail(500, message);
  }
}
