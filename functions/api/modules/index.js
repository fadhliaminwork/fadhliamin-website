import { json, readJson, getUser, sameOrigin, cleanName, isUnique, MAX_MODULES } from '../../../lib/auth.js';

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: 'Not allowed.' }, 403);
  const user = await getUser(request, env);
  if (!user) return json({ error: 'Not logged in.' }, 401);

  const body = await readJson(request);
  const name = cleanName(body && body.name, 60);
  if (!name) return json({ error: 'Give the module a name (up to 60 characters).' }, 400);

  const topic = await env.DB.prepare('SELECT id FROM topics WHERE id = ? AND user_id = ?').bind(Number(body && body.topic_id), user.id).first();
  if (!topic) return json({ error: 'Topic not found.' }, 404);

  const info = await env.DB.prepare('SELECT COUNT(*) AS n, COALESCE(MAX(position), -1) + 1 AS p FROM modules WHERE topic_id = ?').bind(topic.id).first();
  if (info.n >= MAX_MODULES) return json({ error: 'This topic has reached the limit of ' + MAX_MODULES + ' modules.' }, 400);

  try {
    const r = await env.DB.prepare('INSERT INTO modules (user_id, topic_id, name, position) VALUES (?, ?, ?, ?)').bind(user.id, topic.id, name, info.p).run();
    return json({ module: { id: r.meta.last_row_id, topic_id: topic.id, name } });
  } catch (e) {
    if (isUnique(e)) return json({ error: 'This topic already has a module with that name.' }, 409);
    throw e;
  }
}
