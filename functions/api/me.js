import { json, getUser } from '../../lib/auth.js';

export async function onRequestGet({ request, env }) {
  const user = await getUser(request, env);
  if (!user) return json({ error: 'Not logged in.' }, 401);
  return json({ username: user.username });
}
