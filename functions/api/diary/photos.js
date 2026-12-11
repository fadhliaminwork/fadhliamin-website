import { json, readJson, getUser, sameOrigin, MAX_DIARY_PHOTOS, MAX_PHOTO_B64, MAX_THUMB_B64, MAX_DIARY_BYTES } from '../../../lib/auth.js';

// Adds ONE photo (already resized by the browser, sent as base64 JPEG) to one of your posts.
export async function onRequestPost({ request, env, params }) {
  if (!sameOrigin(request)) return json({ error: 'Not allowed.' }, 403);
  const user = await getUser(request, env);
  if (!user) return json({ error: 'Not logged in.' }, 401);

  const post = await env.DB.prepare('SELECT id FROM diary_posts WHERE id = ? AND user_id = ?').bind(Number(params.id), user.id).first();
  if (!post) return json({ error: 'Post not found.' }, 404);

  const body = await readJson(request);
  const thumb = body && typeof body.thumb === 'string' ? body.thumb : '';
  const data = body && typeof body.data === 'string' ? body.data : '';
  // every JPEG file starts with these characters once base64-encoded
  if (!thumb.startsWith('/9j/') || !data.startsWith('/9j/')) return json({ error: 'Only JPEG, PNG or similar photos are supported.' }, 400);
  if (data.length > MAX_PHOTO_B64 || thumb.length > MAX_THUMB_B64) return json({ error: 'That photo is too large.' }, 413);

  const have = await env.DB.prepare('SELECT COUNT(*) AS n FROM diary_photos WHERE post_id = ?').bind(post.id).first();
  if (have.n >= MAX_DIARY_PHOTOS) return json({ error: 'You can add up to ' + MAX_DIARY_PHOTOS + ' photos per post.' }, 400);

  const bytes = data.length + thumb.length;
  const used = await env.DB.prepare('SELECT COALESCE(SUM(bytes), 0) AS n FROM diary_photos WHERE user_id = ?').bind(user.id).first();
  if (used.n + bytes > MAX_DIARY_BYTES) return json({ error: 'Your diary photo storage is full. Delete some posts first.' }, 413);

  const r = await env.DB.prepare('INSERT INTO diary_photos (post_id, user_id, thumb, data, bytes, position) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(post.id, user.id, thumb, data, bytes, Number(body.position) || 0).run();
  return json({ photo: { id: r.meta.last_row_id } });
}
