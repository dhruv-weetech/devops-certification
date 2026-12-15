'use strict';
/* POST /api/generate  -> original SAA-C03 practice questions from a free LLM provider
   Expected conditions (limit reached, provider down, not configured) answer HTTP 200 with {ok:false,error,message}
   so browsers do not log them as network errors; real misuse still gets 401/405.
   GET  /api/generate  -> availability status (no secrets)
   Secrets live only in Vercel environment variables. */
const { build } = require('./_lib/providers.js');
const { SYSTEM, buildPrompt } = require('./_lib/prompt.js');
const { extractJson, validateAll } = require('./_lib/validate.js');
const { SERVICES, TASKS } = require('../assets/catalog.js');

const env = (k, d) => { const v = (process.env[k] || '').trim(); return v === '' ? d : v; };
const DAILY = Math.max(1, parseInt(env('AI_DAILY_LIMIT', '30'), 10) || 30);          // requests per learner per day
const PER_MIN = Math.max(1, parseInt(env('AI_PER_MINUTE_LIMIT', '4'), 10) || 4);     // requests per learner per minute
const GLOBAL_DAILY = Math.max(1, parseInt(env('AI_GLOBAL_DAILY_LIMIT', '400'), 10) || 400); // per warm server instance
const BUDGET_MS = 52000;
// Seconds a provider asks us to wait: Retry-After header, or text like "Please try again in 5.2s" / "350ms" / "1m3s".
function waitSeconds(e) {
  if (e.retryAfter) return e.retryAfter;
  const m = /try again in\s+(?:(\d+)m)?\s*([\d.]+)\s*(ms|s)?/i.exec(e.message || '');
  if (!m) return 0;
  return Math.ceil(Number(m[1] || 0) * 60 + (m[3] === 'ms' ? Number(m[2]) / 1000 : Number(m[2])));
}
// Free tiers cap tokens per request/minute (Groq free is roughly 6-12K TPM), so keep batches small.
const BATCH = Math.min(5, Math.max(1, parseInt(env('AI_BATCH', '3'), 10) || 3));

// ---- best-effort in-memory state (resets when the serverless instance recycles) ----
const users = new Map();      // key -> {day, n, hits:[ts]}
const cooldown = new Map();   // provider id -> epoch ms until which it is skipped
const tokenCache = new Map(); // access token -> {uid, exp}
const globalCount = { day: '', n: 0 };
const dayKey = () => new Date().toISOString().slice(0, 10);

function quota(key) {
  const day = dayKey(); let u = users.get(key);
  if (!u || u.day !== day) { u = { day, n: 0, hits: [] }; users.set(key, u); }
  const now = Date.now(); u.hits = u.hits.filter(t => now - t < 60000);
  return u;
}

async function verifyUser(req) {
  const url = env('SUPABASE_URL', ''), anon = env('SUPABASE_ANON_KEY', '');
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'anon').split(',')[0].trim();
  if (!url || !anon) return { key: 'ip:' + ip, verified: false };   // Supabase not configured on the server: IP-based limits only
  const m = /^Bearer\s+(.+)$/i.exec(req.headers.authorization || '');
  if (!m) return null;
  const token = m[1], hit = tokenCache.get(token);
  if (hit && hit.exp > Date.now()) return { key: 'u:' + hit.uid, verified: true };
  try {
    const r = await fetch(url.replace(/\/$/, '') + '/auth/v1/user', { headers: { apikey: anon, Authorization: 'Bearer ' + token } });
    if (!r.ok) return null;
    const u = await r.json();
    if (!u || !u.id) return null;
    tokenCache.set(token, { uid: u.id, exp: Date.now() + 5 * 60000 });
    if (tokenCache.size > 500) tokenCache.clear();
    return { key: 'u:' + u.id, verified: true };
  } catch (e) { return null; }
}

const send = (res, code, obj, headers) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); for (const k in headers || {}) res.setHeader(k, headers[k]); res.end(JSON.stringify(obj)); };

const str = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);

function cleanInput(b) {
  b = b && typeof b === 'object' ? b : {};
  const count = Math.min(BATCH, Math.max(1, parseInt(b.count, 10) || BATCH));
  const level = ['easy', 'medium', 'hard'].includes(b.level) ? b.level : 'medium';
  const domain = [1, 2, 3, 4].includes(+b.domain) ? +b.domain : 0;
  const task = TASKS.find(t => t[0] === b.task) ? b.task : '';
  const service = SERVICES.find(s => s[0] === b.service) ? b.service : '';
  const type = ['single', 'multiple', 'mixed'].includes(b.type) ? b.type : 'mixed';
  const avoid = (Array.isArray(b.avoid) ? b.avoid : []).slice(0, 14).map(a => str(a, 150)).filter(Boolean);
  const focus = (Array.isArray(b.focus) ? b.focus : []).slice(0, 4).map(a => str(a, 80)).filter(Boolean);
  const themes = (Array.isArray(b.themes) ? b.themes : []).slice(0, 3).map(a => str(a, 40)).filter(Boolean);
  return { count, level, domain, task, service, type, avoid, focus, themes };
}

module.exports = async function handler(req, res) {
  const providers = build();
  if (req.method === 'GET') {
    return send(res, 200, { available: providers.length > 0, providers: [...new Set(providers.map(p => p.label))], dailyLimit: DAILY, batch: BATCH });
  }
  if (req.method !== 'POST') return send(res, 405, { error: 'method', message: 'Use POST.' }, { Allow: 'GET, POST' });
  if (!providers.length) return send(res, 200, { ok: false, error: 'unconfigured', message: 'AI question generation is not configured on this site yet.' });

  const who = await verifyUser(req);
  if (!who) return send(res, 401, { error: 'auth', message: 'Please sign in again to generate questions.' });

  const day = dayKey();
  if (globalCount.day !== day) { globalCount.day = day; globalCount.n = 0; }
  const u = quota(who.key);
  if (u.n >= DAILY) return send(res, 200, { ok: false, error: 'limit', scope: 'user', message: `You have used today's ${DAILY} AI generation requests. They reset at 00:00 UTC. Practise the question bank or your saved AI questions meanwhile.` });
  if (u.hits.length >= PER_MIN) return send(res, 200, { ok: false, error: 'limit', scope: 'rate', retryAfter: 30, message: 'Too many requests in a minute. Please wait a few seconds and try again.' }, { 'Retry-After': '30' });
  if (globalCount.n >= GLOBAL_DAILY) return send(res, 200, { ok: false, error: 'limit', scope: 'global', message: 'The shared free AI allowance for today has been used up. Please try again tomorrow.' });

  const input = cleanInput(req.body);
  const prompt = buildPrompt(input);
  const started = Date.now();
  const failures = [];
  let limited = 0, tried = 0;
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // Round 2 only happens when every provider was merely rate-limited for a few seconds (per-minute limits on free tiers):
  // wait for the shortest cooldown instead of failing the learner's request.
  for (let round = 0; round < 2; round++) {
    let hardFail = false;
    limited = 0; tried = 0;
    for (const p of providers) {
      if ((cooldown.get(p.id) || 0) > Date.now()) { limited++; failures.push(p.label + ': cooling down'); continue; }
      const left = BUDGET_MS - (Date.now() - started);
      if (left < 6000) break;
      tried++;
      try {
        const text = await p.call(SYSTEM, prompt, Math.min(left, 30000), 700 + 650 * input.count);   // small token reservation: free plans meter tokens per minute
        const { good, rejected } = validateAll(extractJson(text), input);
        if (!good.length) throw Object.assign(new Error('no valid questions: ' + rejected.slice(0, 3).join(', ')), { status: 422 });
        u.n++; u.hits.push(Date.now()); globalCount.n++;
        return send(res, 200, { ok: true, questions: good, provider: p.label, model: p.model, rejected: rejected.length, remainingToday: Math.max(0, DAILY - u.n), dailyLimit: DAILY });
      } catch (e) {
        const st = e.status || 0;
        if (st === 429 || /quota|rate.?limit|resource.?exhausted/i.test(e.message || '')) {
          limited++;
          const daily = /per day|\bTPD\b|\bRPD\b|daily/i.test(e.message || '');
          cooldown.set(p.id, Date.now() + (daily ? 3600 : Math.min(300, Math.max(5, waitSeconds(e) || 30) + 2)) * 1000);
        } else {
          hardFail = true;
          if (st === 401 || st === 403 || st === 404) cooldown.set(p.id, Date.now() + 10 * 60000); // bad key / retired model name
        }
        failures.push(`${p.label}(${p.model}): ${st || 'err'} ${String(e.message).slice(0, 90)}`);
      }
    }
    const waits = providers.map(p => (cooldown.get(p.id) || 0) - Date.now()).filter(w => w > 0);
    const soonest = waits.length ? Math.min(...waits) : Infinity;
    const timeLeft = BUDGET_MS - (Date.now() - started);
    if (round === 0 && limited && !hardFail && soonest <= 25000 && timeLeft > soonest + 10000) { await sleep(soonest + 300); continue; }
    break;
  }
  console.error('AI generation failed:', failures.join(' | '));
  const detail = failures.slice(0, 3).join(' | ').slice(0, 300);   // provider status codes/messages only; never contains keys
  if (limited && limited >= (tried || 1)) return send(res, 200, { ok: false, error: 'limit', scope: 'provider', retryAfter: 60, detail, message: 'The free AI provider is rate-limited right now (free tiers allow only a few requests per minute and per day). Wait about a minute and try again, or keep practising with the saved questions and the question bank.' }, { 'Retry-After': '60' });
  return send(res, 200, { ok: false, error: 'unavailable', detail: failures.join(' | ').slice(0, 400), message: 'AI generation is temporarily unavailable. You can keep practising with the question bank.' });
};
