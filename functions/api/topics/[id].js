import { json, readJson, getUser, sameOrigin, cleanName, isUnique } from '../../../lib/auth.js';

export async function onRequestPut({ request, env, params }) {
  if (!sameOrigin(request)) return json({ error: 'Not allowed.' }, 403);
  const user = await getUser(request, env);
  if (!user) return json({ error: 'Not logged in.' }, 401);

  const body = await readJson(request);
  const name = cleanName(body && body.name, 40);
  if (!name) return json({ error: 'Give the topic a name (up to 40 characters).' }, 400);

  const old = await env.DB.prepare('SELECT id, name FROM topics WHERE id = ? AND user_id = ?').bind(Number(params.id), user.id).first();
  if (!old) return json({ error: 'Topic not found.' }, 404);

  try {
    await env.DB.batch([
      env.DB.prepare('UPDATE topics SET name = ? WHERE id = ? AND user_id = ?').bind(name, old.id, user.id),
      env.DB.prepare('UPDATE notes SET topic = ? WHERE user_id = ? AND topic = ?').bind(name, user.id, old.name),
    ]);
  } catch (e) {
    if (isUnique(e)) return json({ error: 'You already have a topic with that name.' }, 409);
    throw e;
  }
  return json({ ok: true });
}

export async function onRequestDelete({ request, env, params }) {
  if (!sameOrigin(request)) return json({ error: 'Not allowed.' }, 403);
  const user = await getUser(request, env);
  if (!user) return json({ error: 'Not logged in.' }, 401);

  const t = await env.DB.prepare('SELECT id, name FROM topics WHERE id = ? AND user_id = ?').bind(Number(params.id), user.id).first();
  if (!t) return json({ error: 'Topic not found.' }, 404);

  const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM notes WHERE user_id = ? AND topic = ?').bind(user.id, t.name).first();
  if (count.n > 0 && new URL(request.url).searchParams.get('withNotes') !== '1') {
    return json({ error: 'This topic still has notes.', notes: count.n }, 409);
  }
  await env.DB.batch([
    env.DB.prepare('DELETE FROM notes WHERE user_id = ? AND topic = ?').bind(user.id, t.name),
    env.DB.prepare('DELETE FROM modules WHERE topic_id = ? AND user_id = ?').bind(t.id, user.id),
    env.DB.prepare('DELETE FROM topics WHERE id = ? AND user_id = ?').bind(t.id, user.id),
  ]);
  return json({ ok: true });
}
