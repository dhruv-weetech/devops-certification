// Generate the browser-side Supabase config at build time from Vercel env vars.
const fs = require('node:fs');
const path = require('node:path');

const url = process.env.SUPABASE_URL;
const anonKey = process.env.SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error('Missing SUPABASE_URL or SUPABASE_ANON_KEY. Add both in Vercel → Project Settings → Environment Variables, then redeploy.');
}
if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url)) {
  throw new Error('SUPABASE_URL must be your Supabase Project URL, e.g. https://your-project-ref.supabase.co (not your Vercel website URL).');
}
if (!anonKey.startsWith('sb_publishable_') && !anonKey.startsWith('eyJ')) {
  throw new Error('SUPABASE_ANON_KEY must be a Supabase Publishable key (sb_publishable_...) or legacy anon JWT. Never use a secret/service-role key.');
}
const target = path.join(__dirname, '..', 'assets', 'supabase-config.js');
const contents = '/* Generated at build time from Vercel Environment Variables. */\n' +
  'window.SUPABASE_CONFIG = ' + JSON.stringify({url:url.replace(/\/$/,''), anonKey}, null, 2) + ';\n';
fs.writeFileSync(target, contents, {encoding:'utf8', mode:0o644});
console.log('Generated assets/supabase-config.js from Vercel environment variables.');
