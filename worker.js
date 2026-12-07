// Entry point for the Worker. Only /api/* requests reach this file;
// everything else is served as normal static files by Cloudflare.
import { json } from './lib/auth.js';
import * as setup from './functions/api/setup.js';
import * as login from './functions/api/login.js';
import * as logout from './functions/api/logout.js';
import * as me from './functions/api/me.js';
import * as notesIndex from './functions/api/notes/index.js';
import * as noteById from './functions/api/notes/[id].js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '');

    if (!path.startsWith('/api/')) {
      return env.ASSETS.fetch(request);
    }

    let mod = null;
    let params = {};
    if (path === '/api/setup') mod = setup;
    else if (path === '/api/login') mod = login;
    else if (path === '/api/logout') mod = logout;
    else if (path === '/api/me') mod = me;
    else if (path === '/api/notes') mod = notesIndex;
    else {
      const m = path.match(/^\/api\/notes\/(\d+)$/);
      if (m) {
        mod = noteById;
        params = { id: m[1] };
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
