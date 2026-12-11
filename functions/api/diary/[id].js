import { json, readJson, getUser, sameOrigin, MAX_NOTE_CHARS } from '../../../lib/auth.js';

export async function onRequestPut({ request, env, params }) {
  if (!sameOrigin(request)) return json({ error: 'Not allowed.' }, 403);
  const user = await getUser(request, env);
  if (!user) return json({ error: 'Not logged in.' }, 401);

  const body = await readJson(request);
  const caption = String((body && body.caption) || '');
  if (caption.length > MAX_NOTE_CHARS) return json({ error: 'This caption is too long for one post.' }, 413);

  const post = await env.DB.prepare('SELECT id FROM diary_posts WHERE id = ? AND user_id = ?').bind(Number(params.id), user.id).first();
  if (!post) return json({ error: 'Post not found.' }, 404);
  if (!caption.trim()) {
    const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM diary_photos WHERE post_id = ?').bind(post.id).first();
    if (c.n === 0) return json({ error: 'A post without photos needs a caption.' }, 400);
  }
  const now = Date.now();
  await env.DB.prepare('UPDATE diary_posts SET caption = ?, updated_at = ? WHERE id = ? AND user_id = ?').bind(caption, now, post.id, user.id).run();
  return json({ ok: true, updated_at: now });
}

export async function onRequestDelete({ request, env, params }) {
  if (!sameOrigin(request)) return json({ error: 'Not allowed.' }, 403);
  const user = await getUser(request, env);
  if (!user) return json({ error: 'Not logged in.' }, 401);

  const post = await env.DB.prepare('SELECT id FROM diary_posts WHERE id = ? AND user_id = ?').bind(Number(params.id), user.id).first();
  if (!post) return json({ error: 'Post not found.' }, 404);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM diary_photos WHERE post_id = ? AND user_id = ?').bind(post.id, user.id),
    env.DB.prepare('DELETE FROM diary_posts WHERE id = ? AND user_id = ?').bind(post.id, user.id),
  ]);
  return json({ ok: true });
}
