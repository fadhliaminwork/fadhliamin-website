// One-time account creation. It only works while no user exists yet,
// and only with the SETUP_KEY secret you set in Cloudflare.
import { json, readJson, newSalt, hashPassword, safeEqual } from '../../lib/auth.js';

export async function onRequestPost({ request, env }) {
  if (!env.SETUP_KEY) return json({ error: 'Setup is switched off.' }, 403);

  const body = await readJson(request);
  if (!body) return json({ error: 'Invalid request.' }, 400);

  const existing = await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first();
  if (existing.n > 0) return json({ error: 'An account already exists.' }, 403);

  if (typeof body.key !== 'string' || !safeEqual(body.key, env.SETUP_KEY)) {
    return json({ error: 'Wrong setup key.' }, 403);
  }

  const username = String(body.username || '').trim().toLowerCase();
  const password = String(body.password || '');
  if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
    return json({ error: 'Username must be 3-32 characters: letters, numbers, dot, dash or underscore.' }, 400);
  }
  if (password.length < 10) {
    return json({ error: 'Password must be at least 10 characters.' }, 400);
  }

  const salt = newSalt();
  const hash = await hashPassword(password, salt);
  await env.DB.prepare('INSERT INTO users (username, password_hash, salt, created_at) VALUES (?, ?, ?, ?)')
    .bind(username, hash, salt, Date.now())
    .run();

  return json({ ok: true });
}
