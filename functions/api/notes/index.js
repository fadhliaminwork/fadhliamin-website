import { json, readJson, getUser, sameOrigin, resolveTopicModule, MAX_NOTE_CHARS, MAX_USER_CHARS } from '../../../lib/auth.js';

export async function onRequestGet({ request, env }) {
  const user = await getUser(request, env);
  if (!user) return json({ error: 'Not logged in.' }, 401);
  const { results } = await env.DB.prepare(
    'SELECT id, topic, module, content, created_at, updated_at FROM notes WHERE user_id = ? ORDER BY created_at DESC, id DESC'
  ).bind(user.id).all();
  return json({ notes: results });
}

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: 'Not allowed.' }, 403);
  const user = await getUser(request, env);
  if (!user) return json({ error: 'Not logged in.' }, 401);

  const body = await readJson(request);
  const content = String((body && body.content) || '');
  if (!content.trim()) return json({ error: 'The note is empty.' }, 400);
  if (content.length > MAX_NOTE_CHARS) return json({ error: 'This note is too long for one entry. Split it into two notes.' }, 413);

  const tm = await resolveTopicModule(env, user.id, body && body.topic, body && body.module);
  if (tm.error) return json({ error: tm.error }, 400);

  const used = await env.DB.prepare('SELECT COALESCE(SUM(LENGTH(content)), 0) AS n FROM notes WHERE user_id = ?').bind(user.id).first();
  if (used.n + content.length > MAX_USER_CHARS) return json({ error: 'Your account storage is full. Delete some notes first.' }, 413);

  const now = Date.now();
  const r = await env.DB.prepare('INSERT INTO notes (user_id, topic, module, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(user.id, tm.topic, tm.module, content, now, now).run();
  return json({ note: { id: r.meta.last_row_id, topic: tm.topic, module: tm.module, content, created_at: now, updated_at: now } });
}
