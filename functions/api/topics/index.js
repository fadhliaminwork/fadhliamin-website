import { json, readJson, getUser, sameOrigin, cleanName, isUnique, PALETTE, MAX_TOPICS } from '../../../lib/auth.js';

export async function onRequestGet({ request, env }) {
  const user = await getUser(request, env);
  if (!user) return json({ error: 'Not logged in.' }, 401);
  const t = (await env.DB.prepare('SELECT id, name, color FROM topics WHERE user_id = ? ORDER BY position, id').bind(user.id).all()).results;
  const m = (await env.DB.prepare('SELECT id, topic_id, name FROM modules WHERE user_id = ? ORDER BY position, id').bind(user.id).all()).results;
  return json({ topics: t.map((x) => ({ ...x, modules: m.filter((y) => y.topic_id === x.id) })) });
}

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: 'Not allowed.' }, 403);
  const user = await getUser(request, env);
  if (!user) return json({ error: 'Not logged in.' }, 401);

  const body = await readJson(request);
  const name = cleanName(body && body.name, 40);
  if (!name) return json({ error: 'Give the topic a name (up to 40 characters).' }, 400);

  const info = await env.DB.prepare('SELECT COUNT(*) AS n, COALESCE(MAX(position), -1) + 1 AS p FROM topics WHERE user_id = ?').bind(user.id).first();
  if (info.n >= MAX_TOPICS) return json({ error: 'You have reached the limit of ' + MAX_TOPICS + ' topics.' }, 400);

  const color = PALETTE[info.n % PALETTE.length];
  try {
    const r = await env.DB.prepare('INSERT INTO topics (user_id, name, color, position) VALUES (?, ?, ?, ?)').bind(user.id, name, color, info.p).run();
    return json({ topic: { id: r.meta.last_row_id, name, color, modules: [] } });
  } catch (e) {
    if (isUnique(e)) return json({ error: 'You already have a topic with that name.' }, 409);
    throw e;
  }
}
