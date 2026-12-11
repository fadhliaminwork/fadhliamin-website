import { json, getUser } from '../../../lib/auth.js';

// Returns one full-size photo (base64 JPEG) for the logged-in owner only.
export async function onRequestGet({ request, env, params }) {
  const user = await getUser(request, env);
  if (!user) return json({ error: 'Not logged in.' }, 401);
  const row = await env.DB.prepare('SELECT data FROM diary_photos WHERE id = ? AND user_id = ?').bind(Number(params.id), user.id).first();
  if (!row) return json({ error: 'Photo not found.' }, 404);
  return json({ data: row.data }, 200, { 'Cache-Control': 'private, max-age=86400' });
}
