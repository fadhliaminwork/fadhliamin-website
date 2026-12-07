import { json, readJson, hashPassword, safeEqual, sha256, randomToken, sessionCookie, sameOrigin, SESSION_SECONDS } from '../../lib/auth.js';

const MAX_FAILS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const DUMMY_SALT = 'AAAAAAAAAAAAAAAAAAAAAA==';

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: 'Not allowed.' }, 403);

  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const now = Date.now();

  await env.DB.prepare('DELETE FROM login_attempts WHERE at < ?').bind(now - WINDOW_MS).run();
  const fails = await env.DB.prepare('SELECT COUNT(*) AS n FROM login_attempts WHERE ip = ?').bind(ip).first();
  if (fails.n >= MAX_FAILS) {
    return json({ error: 'Too many failed attempts. Try again in 15 minutes.' }, 429);
  }

  const body = await readJson(request);
  const username = String((body && body.username) || '').trim().toLowerCase();
  const password = String((body && body.password) || '');

  const user = await env.DB.prepare('SELECT id, password_hash, salt FROM users WHERE username = ?')
    .bind(username)
    .first();

  // Always run the hash so a wrong username takes as long as a wrong password.
  const attempt = await hashPassword(password, user ? user.salt : DUMMY_SALT);
  const ok = user && safeEqual(attempt, user.password_hash);

  if (!ok) {
    await env.DB.prepare('INSERT INTO login_attempts (ip, at) VALUES (?, ?)').bind(ip, now).run();
    return json({ error: 'Wrong username or password.' }, 401);
  }

  await env.DB.prepare('DELETE FROM login_attempts WHERE ip = ?').bind(ip).run();
  await env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now).run();

  const token = randomToken();
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(await sha256(token), user.id, now + SESSION_SECONDS * 1000)
    .run();

  return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(token) });
}
