// Shared helpers for the notes system (runs on Cloudflare Pages Functions).

export const MAX_NOTE_CHARS = 900000; // D1 rows hold about 1 MB
export const MAX_USER_CHARS = 10000000; // about 10 MB of text per account
export const MAX_TOPICS = 30;
export const MAX_MODULES = 40;
export const MAX_DIARY_PHOTOS = 10; // photos per diary post
export const MAX_PHOTO_B64 = 1800000; // characters per full photo (D1 rows hold about 2 MB)
export const MAX_THUMB_B64 = 250000;
export const MAX_DIARY_BYTES = 250000000; // about 250 MB of photos per account
export const SESSION_SECONDS = 60 * 60 * 24 * 7; // 7 days
export const PALETTE = ['#D10F1F', '#2BB673', '#1E9BF0', '#F28C28', '#0AA5A5', '#E0529C', '#6B7280', '#B8860B'];

// Trim, collapse spaces, and check length. Returns null when invalid.
export function cleanName(value, max) {
  const s = String(value || '').replace(/\s+/g, ' ').trim();
  return s.length >= 1 && s.length <= max ? s : null;
}

export const isUnique = (e) => /UNIQUE/i.test(String((e && e.message) || e));

// The five topics (and sub-modules) the original account already had.
const DEFAULTS = [
  ['Infor OS', '#D10F1F', ['Workspace', 'Infor ION Workflow', 'API', 'Document Management', 'CloudSuite Analytics & Birst', 'General']],
  ['Infor Syteline', '#2BB673', ['Finance', 'Production & Shop Floor', 'Inventory & Material Management', 'Sales & CRM', 'Projects & Service', 'Payroll / HR & EDI', 'Advanced Planning & Scheduling (APS)', 'Quality Control Solution (QCS)']],
  ['Velocity Suites', '#1E9BF0', []],
  ['Axacute', '#F28C28', []],
  ['LMWPro', '#4DB6E8', []],
];

// Creates / upgrades tables the first time they are needed. Safe to run repeatedly.
let schemaChecked = false;
export async function ensureSchema(env) {
  if (schemaChecked) return;
  const db = env.DB;

  const cols = (await db.prepare('PRAGMA table_info(notes)').all()).results;
  if (!cols.some((c) => c.name === 'module')) {
    try {
      await db.prepare("ALTER TABLE notes ADD COLUMN module TEXT NOT NULL DEFAULT ''").run();
    } catch (e) {
      // another request may have added it already
    }
  }

  const had = await db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'topics'").first();
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS topics (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL,
      name TEXT NOT NULL COLLATE NOCASE, color TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0,
      UNIQUE (user_id, name))`),
    db.prepare(`CREATE TABLE IF NOT EXISTS modules (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, topic_id INTEGER NOT NULL,
      name TEXT NOT NULL COLLATE NOCASE, position INTEGER NOT NULL DEFAULT 0,
      UNIQUE (topic_id, name))`),
    db.prepare('CREATE TABLE IF NOT EXISTS signup_attempts (ip TEXT NOT NULL, at INTEGER NOT NULL)'),
    db.prepare(`CREATE TABLE IF NOT EXISTS diary_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, caption TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_diary_user ON diary_posts (user_id, id)'),
    db.prepare(`CREATE TABLE IF NOT EXISTS diary_photos (
      id INTEGER PRIMARY KEY AUTOINCREMENT, post_id INTEGER NOT NULL, user_id INTEGER NOT NULL,
      thumb TEXT NOT NULL, data TEXT NOT NULL, bytes INTEGER NOT NULL, position INTEGER NOT NULL DEFAULT 0)`),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_photos_post ON diary_photos (post_id)'),
  ]);

  // First upgrade only: give the accounts that already exist their current topics.
  if (!had) {
    const users = (await db.prepare('SELECT id FROM users').all()).results;
    const stmts = [];
    for (const u of users) {
      DEFAULTS.forEach(([name, color, mods], i) => {
        stmts.push(db.prepare('INSERT OR IGNORE INTO topics (user_id, name, color, position) VALUES (?, ?, ?, ?)').bind(u.id, name, color, i));
        mods.forEach((m, j) =>
          stmts.push(
            db.prepare('INSERT OR IGNORE INTO modules (user_id, topic_id, name, position) SELECT ?, id, ?, ? FROM topics WHERE user_id = ? AND name = ?')
              .bind(u.id, m, j, u.id, name)
          )
        );
      });
    }
    if (stmts.length) await db.batch(stmts);
  }
  schemaChecked = true;
}

// Checks that the topic (and optional module) belong to this user. Returns canonical names.
export async function resolveTopicModule(env, userId, topicName, moduleName) {
  const t = await env.DB.prepare('SELECT id, name FROM topics WHERE user_id = ? AND name = ?')
    .bind(userId, String(topicName || ''))
    .first();
  if (!t) return { error: 'Choose one of your topics.' };
  const wanted = String(moduleName || '');
  if (!wanted) return { topic: t.name, module: '' };
  const m = await env.DB.prepare('SELECT name FROM modules WHERE topic_id = ? AND name = ?').bind(t.id, wanted).first();
  if (!m) return { error: 'Choose a valid module.' };
  return { topic: t.name, module: m.name };
}

const enc = new TextEncoder();

const toB64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const fromB64 = (str) => Uint8Array.from(atob(str), (c) => c.charCodeAt(0));

export function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

export function newSalt() {
  return toB64(crypto.getRandomValues(new Uint8Array(16)));
}

export async function hashPassword(password, saltB64) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: fromB64(saltB64), iterations: 100000 },
    key,
    256
  );
  return toB64(bits);
}

export function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function sha256(text) {
  return toB64(await crypto.subtle.digest('SHA-256', enc.encode(text)));
}

export function randomToken() {
  return toB64(crypto.getRandomValues(new Uint8Array(32)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export function sessionCookie(token, maxAge = SESSION_SECONDS) {
  return `sid=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}

function readCookie(request, name) {
  const header = request.headers.get('Cookie') || '';
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return rest.join('=');
  }
  return null;
}

export async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

// Returns { id, username } for a logged-in request, or null.
export async function getUser(request, env) {
  await ensureSchema(env);
  const token = readCookie(request, 'sid');
  if (!token) return null;
  const tokenHash = await sha256(token);
  return await env.DB.prepare(
    `SELECT users.id AS id, users.username AS username
     FROM sessions JOIN users ON users.id = sessions.user_id
     WHERE sessions.token_hash = ? AND sessions.expires_at > ?`
  )
    .bind(tokenHash, Date.now())
    .first();
}

// For write requests: block anything that did not come from this same site.
export function sameOrigin(request) {
  const origin = request.headers.get('Origin');
  if (!origin) return true; // same-origin GET-style requests may omit it
  return origin === new URL(request.url).origin;
}
