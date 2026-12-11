// Entry point for the Worker. Only /api/* requests reach this file;
// everything else is served as normal static files by Cloudflare.
import { json } from './lib/auth.js';
import * as register from './functions/api/register.js';
import * as login from './functions/api/login.js';
import * as logout from './functions/api/logout.js';
import * as me from './functions/api/me.js';
import * as notesIndex from './functions/api/notes/index.js';
import * as noteById from './functions/api/notes/[id].js';
import * as topicsIndex from './functions/api/topics/index.js';
import * as topicById from './functions/api/topics/[id].js';
import * as modulesIndex from './functions/api/modules/index.js';
import * as moduleById from './functions/api/modules/[id].js';
import * as diaryIndex from './functions/api/diary/index.js';
import * as diaryById from './functions/api/diary/[id].js';
import * as diaryPhotosPost from './functions/api/diary/photos.js';
import * as diaryPhotoGet from './functions/api/diary/photo.js';

const STATIC = {
  '/api/register': register, '/api/login': login, '/api/logout': logout, '/api/me': me,
  '/api/notes': notesIndex, '/api/diary': diaryIndex, '/api/topics': topicsIndex, '/api/modules': modulesIndex,
};
const BY_ID = [
  [/^\/api\/notes\/(\d+)$/, noteById],
  [/^\/api\/topics\/(\d+)$/, topicById],
  [/^\/api\/modules\/(\d+)$/, moduleById],
  [/^\/api\/diary\/(\d+)$/, diaryById],
  [/^\/api\/diary\/(\d+)\/photos$/, diaryPhotosPost],
  [/^\/api\/diary\/photo\/(\d+)$/, diaryPhotoGet],
];

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname.replace(/\/+$/, '');
    if (!path.startsWith('/api/')) return env.ASSETS.fetch(request);

    let mod = STATIC[path] || null;
    let params = {};
    if (!mod) {
      for (const [re, m] of BY_ID) {
        const hit = path.match(re);
        if (hit) { mod = m; params = { id: hit[1] }; break; }
      }
    }
    if (!mod) return json({ error: 'Not found.' }, 404);

    const method = request.method.charAt(0) + request.method.slice(1).toLowerCase();
    const handler = mod['onRequest' + method];
    if (!handler) return json({ error: 'Method not allowed.' }, 405);
    try {
      return await handler({ request, env, params });
    } catch (e) {
      return json({ error: 'Server error. Try again.' }, 500);
    }
  },
};
