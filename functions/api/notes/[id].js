import { json, readJson, getUser, sameOrigin, TOPICS, MAX_NOTE_CHARS, validModule } from '../../../lib/auth.js';

export async function onRequestPut({ request, env, params }) {
  if (!sameOrigin(request)) return json({ error: 'Not allowed.' }, 403);
  const user = await getUser(request, env);
  if (!user) return json({ error: 'Not logged in.' }, 401);

  const body = await readJson(request);
  const content = String((body && body.content) || '');
  const topic = body && body.topic;
  const module = String((body && body.module) || '');

  if (!TOPICS.includes(topic)) return json({ error: 'Choose one of the four topics.' }, 400);
  if (!validModule(topic, module)) return json({ error: 'Choose a valid module.' }, 400);
  if (!content.trim()) return json({ error: 'The note is empty.' }, 400);
  if (content.length > MAX_NOTE_CHARS) return json({ error: 'This note is too long for one entry.' }, 413);

  const now = Date.now();
  const result = await env.DB.prepare(
    'UPDATE notes SET topic = ?, module = ?, content = ?, updated_at = ? WHERE id = ? AND user_id = ?'
  )
    .bind(topic, module, content, now, Number(params.id), user.id)
    .run();

  if (!result.meta.changes) return json({ error: 'Note not found.' }, 404);
  return json({ ok: true, updated_at: now });
}

export async function onRequestDelete({ request, env, params }) {
  if (!sameOrigin(request)) return json({ error: 'Not allowed.' }, 403);
  const user = await getUser(request, env);
  if (!user) return json({ error: 'Not logged in.' }, 401);

  const result = await env.DB.prepare('DELETE FROM notes WHERE id = ? AND user_id = ?')
    .bind(Number(params.id), user.id)
    .run();

  if (!result.meta.changes) return json({ error: 'Note not found.' }, 404);
  return json({ ok: true });
}
