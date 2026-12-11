import { json, readJson, getUser, sameOrigin, MAX_NOTE_CHARS, MAX_DIARY_PHOTOS } from '../../../lib/auth.js';

const PAGE = 10;

// Newest first. Thumbnails come with the list; full photos are fetched when opened.
export async function onRequestGet({ request, env }) {
  const user = await getUser(request, env);
  if (!user) return json({ error: 'Not logged in.' }, 401);

  const before = Number(new URL(request.url).searchParams.get('before')) || Number.MAX_SAFE_INTEGER;
  const posts = (await env.DB.prepare(
    'SELECT id, caption, created_at, updated_at FROM diary_posts WHERE user_id = ? AND id < ? ORDER BY id DESC LIMIT ?'
  ).bind(user.id, before, PAGE + 1).all()).results;
  const more = posts.length > PAGE;
  if (more) posts.pop();

  const byPost = {};
  if (posts.length) {
    const marks = posts.map(() => '?').join(',');
    const photos = (await env.DB.prepare(
      `SELECT id, post_id, thumb FROM diary_photos WHERE user_id = ? AND post_id IN (${marks}) ORDER BY position, id`
    ).bind(user.id, ...posts.map((p) => p.id)).all()).results;
    for (const ph of photos) (byPost[ph.post_id] = byPost[ph.post_id] || []).push({ id: ph.id, thumb: ph.thumb });
  }
  const total = await env.DB.prepare('SELECT COUNT(*) AS n FROM diary_posts WHERE user_id = ?').bind(user.id).first();
  return json({ posts: posts.map((p) => ({ ...p, photos: byPost[p.id] || [] })), more, total: total.n });
}

// Step 1 of posting: creates the post (with the server's own timestamp). Photos are added one by one afterwards.
export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: 'Not allowed.' }, 403);
  const user = await getUser(request, env);
  if (!user) return json({ error: 'Not logged in.' }, 401);

  const body = await readJson(request);
  const caption = String((body && body.caption) || '');
  const count = Number(body && body.photoCount) || 0;
  if (!caption.trim() && count < 1) return json({ error: 'Add a photo or write something first.' }, 400);
  if (caption.length > MAX_NOTE_CHARS) return json({ error: 'This caption is too long for one post.' }, 413);
  if (count < 0 || count > MAX_DIARY_PHOTOS) return json({ error: 'You can add up to ' + MAX_DIARY_PHOTOS + ' photos per post.' }, 400);

  const now = Date.now();
  const r = await env.DB.prepare('INSERT INTO diary_posts (user_id, caption, created_at, updated_at) VALUES (?, ?, ?, ?)')
    .bind(user.id, caption, now, now).run();
  return json({ post: { id: r.meta.last_row_id, caption, created_at: now, updated_at: now, photos: [] } });
}
