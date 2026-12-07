NOTES SYSTEM (Cloudflare Worker + static assets version)

Copy ALL of these into the ROOT of your fadhliamin-website repo
(next to index.html), including the hidden file .assetsignore:
  notes.html, worker.js, wrangler.jsonc, .assetsignore, schema.sql
  lib/auth.js
  functions/api/...  (keep this folder as is)

If your repo ALREADY has wrangler.jsonc or wrangler.toml, replace it with this
wrangler.jsonc (keep the same Worker name).

1. D1 database fadhliamin-notes already created, and schema.sql already run in its Console.
2. Open wrangler.jsonc and replace:
     YOUR_WORKER_NAME  -> your Worker's exact name in Cloudflare
     YOUR_DATABASE_ID  -> the Database ID shown on the D1 database page
3. Commit and push to GitHub. Wait for the deploy to finish.
   (The DB binding is added automatically from wrangler.jsonc. No dashboard binding step needed.)
4. Worker > Settings > Variables and secrets > Add secret:
   Name SETUP_KEY, value = any long random text.
5. Visit https://fadhliamin.my/notes#setup and create your username and password.
6. Delete the SETUP_KEY secret. Log in at https://fadhliamin.my/notes
