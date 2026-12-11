import { json, readJson, getUser, sameOrigin, resolveTopicModule, MAX_NOTE_CHARS } from '../../../lib/auth.js';

export async function onRequestPut({ request, env, params }) {
  if (!sameOrigin(request)) return json({ error: 'Not allowed.' }, 403);
  const user = await getUser(request, env);
  if (!user) return json({ error: 'Not logged in.' }, 401);

  const body = await readJson(request);
  const content = String((body && body.content) || '');
  if (!content.trim()) return json({ error: 'The note is empty.' }, 400);
  if (content.length > MAX_NOTE_CHARS) return json({ error: 'This note is too long for one entry.' }, 413);

  const tm = await resolveTopicModule(env, user.id, body && body.topic, body && body.module);
  if (tm.error) return json({ error: tm.error }, 400);

  const now = Date.now();
  const r = await env.DB.prepare('UPDATE notes SET topic = ?, module = ?, content = ?, updated_at = ? WHERE id = ? AND user_id = ?')
    .bind(tm.topic, tm.module, content, now, Number(params.id), user.id).run();
  if (!r.meta.changes) return json({ error: 'Note not found.' }, 404);
  return json({ ok: true, updated_at: now, topic: tm.topic, module: tm.module });
}

export async function onRequestDelete({ request, env, params }) {
  if (!sameOrigin(request)) return json({ error: 'Not allowed.' }, 403);
  const user = await getUser(request, env);
  if (!user) return json({ error: 'Not logged in.' }, 401);
  const r = await env.DB.prepare('DELETE FROM notes WHERE id = ? AND user_id = ?').bind(Number(params.id), user.id).run();
  if (!r.meta.changes) return json({ error: 'Note not found.' }, 404);
  return json({ ok: true });
}
