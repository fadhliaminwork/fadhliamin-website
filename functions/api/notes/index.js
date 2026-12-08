import { json, readJson, getUser, sameOrigin, TOPICS, MAX_NOTE_CHARS, validModule } from '../../../lib/auth.js';

export async function onRequestGet({ request, env }) {
  const user = await getUser(request, env);
  if (!user) return json({ error: 'Not logged in.' }, 401);

  const { results } = await env.DB.prepare(
    'SELECT id, topic, module, content, created_at, updated_at FROM notes WHERE user_id = ? ORDER BY created_at DESC, id DESC'
  )
    .bind(user.id)
    .all();

  return json({ notes: results });
}

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: 'Not allowed.' }, 403);
  const user = await getUser(request, env);
  if (!user) return json({ error: 'Not logged in.' }, 401);

  const body = await readJson(request);
  const topic = body && body.topic;
  const content = String((body && body.content) || '');
  const module = String((body && body.module) || '');

  if (!TOPICS.includes(topic)) return json({ error: 'Choose one of the four topics.' }, 400);
  if (!validModule(topic, module)) return json({ error: 'Choose a valid module.' }, 400);
  if (!content.trim()) return json({ error: 'The note is empty.' }, 400);
  if (content.length > MAX_NOTE_CHARS) {
    return json({ error: 'This note is too long for one entry. Split it into two notes.' }, 413);
  }

  const now = Date.now();
  const result = await env.DB.prepare(
    'INSERT INTO notes (user_id, topic, module, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
  )
    .bind(user.id, topic, module, content, now, now)
    .run();

  return json({
    note: { id: result.meta.last_row_id, topic, module, content, created_at: now, updated_at: now },
  });
}
