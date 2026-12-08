// Shared helpers for the notes system (runs on Cloudflare Pages Functions).

export const TOPICS = ['Infor OS', 'Infor Syteline', 'Velocity Suites', 'Axacute', 'LMWPro'];

// Sub-modules. Topics not listed here have no sub-modules.
export const MODULES = {
  'Infor OS': ['Workspace', 'Infor ION Workflow', 'API', 'Document Management', 'CloudSuite Analytics & Birst', 'General'],
  'Infor Syteline': [
    'Finance',
    'Production & Shop Floor',
    'Inventory & Material Management',
    'Sales & CRM',
    'Projects & Service',
    'Payroll / HR & EDI',
    'Advanced Planning & Scheduling (APS)',
    'Quality Control Solution (QCS)',
  ],
};

export function validModule(topic, module) {
  const list = MODULES[topic];
  if (!list) return module === '';
  return module === '' || list.includes(module);
}

// Adds the "module" column to an existing notes table the first time it is needed.
let schemaChecked = false;
export async function ensureSchema(env) {
  if (schemaChecked) return;
  const { results } = await env.DB.prepare('PRAGMA table_info(notes)').all();
  if (!results.some((c) => c.name === 'module')) {
    try {
      await env.DB.prepare("ALTER TABLE notes ADD COLUMN module TEXT NOT NULL DEFAULT ''").run();
    } catch (e) {
      // another request may have added it already
    }
  }
  schemaChecked = true;
}
export const MAX_NOTE_CHARS = 900000; // D1 rows hold about 1 MB, so this is the practical ceiling
export const SESSION_SECONDS = 60 * 60 * 24 * 7; // 7 days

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
