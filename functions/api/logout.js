import { json, sha256, sessionCookie, sameOrigin } from '../../lib/auth.js';

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: 'Not allowed.' }, 403);

  const match = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)sid=([^;]+)/);
  if (match) {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(match[1])).run();
  }
  return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', 0) });
}
