import { json, readJson, getUser, sameOrigin, cleanName, isUnique } from '../../../lib/auth.js';

const FIND = `SELECT modules.id AS id, modules.name AS name, topics.name AS topic
  FROM modules JOIN topics ON topics.id = modules.topic_id
  WHERE modules.id = ? AND modules.user_id = ?`;

export async function onRequestPut({ request, env, params }) {
  if (!sameOrigin(request)) return json({ error: 'Not allowed.' }, 403);
  const user = await getUser(request, env);
  if (!user) return json({ error: 'Not logged in.' }, 401);

  const body = await readJson(request);
  const name = cleanName(body && body.name, 60);
  if (!name) return json({ error: 'Give the module a name (up to 60 characters).' }, 400);

  const m = await env.DB.prepare(FIND).bind(Number(params.id), user.id).first();
  if (!m) return json({ error: 'Module not found.' }, 404);

  try {
    await env.DB.batch([
      env.DB.prepare('UPDATE modules SET name = ? WHERE id = ? AND user_id = ?').bind(name, m.id, user.id),
      env.DB.prepare('UPDATE notes SET module = ? WHERE user_id = ? AND topic = ? AND module = ?').bind(name, user.id, m.topic, m.name),
    ]);
  } catch (e) {
    if (isUnique(e)) return json({ error: 'This topic already has a module with that name.' }, 409);
    throw e;
  }
  return json({ ok: true });
}

// Notes in a deleted module stay in the topic as "Unsorted".
export async function onRequestDelete({ request, env, params }) {
  if (!sameOrigin(request)) return json({ error: 'Not allowed.' }, 403);
  const user = await getUser(request, env);
  if (!user) return json({ error: 'Not logged in.' }, 401);

  const m = await env.DB.prepare(FIND).bind(Number(params.id), user.id).first();
  if (!m) return json({ error: 'Module not found.' }, 404);

  await env.DB.batch([
    env.DB.prepare("UPDATE notes SET module = '' WHERE user_id = ? AND topic = ? AND module = ?").bind(user.id, m.topic, m.name),
    env.DB.prepare('DELETE FROM modules WHERE id = ? AND user_id = ?').bind(m.id, user.id),
  ]);
  return json({ ok: true });
}
