import { json, readJson, newSalt, hashPassword, sha256, randomToken, sessionCookie, sameOrigin, ensureSchema, isUnique, SESSION_SECONDS } from '../../lib/auth.js';

const MAX_PER_HOUR = 8; // sign-up attempts per IP address

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: 'Not allowed.' }, 403);
  if (env.SIGNUPS_OFF === '1') return json({ error: 'New sign-ups are closed right now.' }, 403);
  await ensureSchema(env);

  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const now = Date.now();
  await env.DB.prepare('DELETE FROM signup_attempts WHERE at < ?').bind(now - 3600000).run();
  const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM signup_attempts WHERE ip = ?').bind(ip).first();
  if (recent.n >= MAX_PER_HOUR) return json({ error: 'Too many sign-ups from this network. Try again later.' }, 429);
  await env.DB.prepare('INSERT INTO signup_attempts (ip, at) VALUES (?, ?)').bind(ip, now).run();

  const body = await readJson(request);
  const username = String((body && body.username) || '').trim().toLowerCase();
  const password = String((body && body.password) || '');
  if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
    return json({ error: 'Username must be 3-32 characters: letters, numbers, dot, dash or underscore.' }, 400);
  }
  if (password.length < 10 || password.length > 200) return json({ error: 'Password must be 10-200 characters.' }, 400);
  if (password.toLowerCase() === username) return json({ error: 'Password must be different from the username.' }, 400);

  const salt = newSalt();
  const hash = await hashPassword(password, salt);
  let userId;
  try {
    const r = await env.DB.prepare('INSERT INTO users (username, password_hash, salt, created_at) VALUES (?, ?, ?, ?)')
      .bind(username, hash, salt, now)
      .run();
    userId = r.meta.last_row_id;
  } catch (e) {
    if (isUnique(e)) return json({ error: 'That username is taken.' }, 409);
    throw e;
  }

  const token = randomToken();
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(await sha256(token), userId, now + SESSION_SECONDS * 1000)
    .run();
  return json({ ok: true, username }, 200, { 'Set-Cookie': sessionCookie(token) });
}
