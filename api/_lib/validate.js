'use strict';
const crypto = require('node:crypto');
const { TASKS, SERVICES } = require('../../assets/catalog.js');

const LETTER_REF = /\b(option|choice|answer)\s*\(?[A-F]\b|\(\s*[A-F]\s*\)/i;
const BANNED = /exam\s*dump|braindump|actual exam question|real exam question/i;
const clean = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
const norm = s => clean(s).toLowerCase().replace(/[^a-z0-9 ]/g, '');

function extractJson(text) {
  if (!text) throw new Error('empty response');
  let t = String(text).trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('no JSON object found');
  return JSON.parse(t.slice(a, b + 1));
}

function matchServices(list, text) {
  const out = new Set();
  for (const raw of Array.isArray(list) ? list : []) {
    const r = clean(raw).toLowerCase();
    if (!r) continue;
    for (const s of SERVICES) {
      if (s[0] === r || s[1].toLowerCase() === r || new RegExp(s[2], 'i').test(raw)) { out.add(s[0]); break; }
    }
  }
  if (!out.size) for (const s of SERVICES) if (new RegExp(s[2], 'i').test(text)) { out.add(s[0]); if (out.size >= 3) break; }
  return [...out].slice(0, 4);
}

function shuffleWithMap(n) {
  const idx = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  return idx; // idx[newPos] = oldPos
}

// Returns a normalised question or throws with a reason.
function validateQuestion(raw, ctx) {
  if (!raw || typeof raw !== 'object') throw new Error('not an object');
  let stem = clean(raw.stem);
  if (stem.length < 40 || stem.length > 1400) throw new Error('stem length');
  const options = (Array.isArray(raw.options) ? raw.options : []).map(clean);
  if (options.length < 4 || options.length > 6) throw new Error('option count');
  if (options.some(o => o.length < 2 || o.length > 400)) throw new Error('option length');
  if (new Set(options.map(norm)).size !== options.length) throw new Error('duplicate options');
  if (options.some(o => /^(all|none) of the above$/i.test(o))) throw new Error('all/none of the above');
  // Models often answer with letters ("A"), numeric strings or option text instead of zero-based indexes: accept those.
  const toIdx = v => {
    if (typeof v === 'number') return v;
    const t = clean(v);
    if (/^\d+$/.test(t)) return Number(t);
    if (/^[A-F]$/i.test(t)) return t.toUpperCase().charCodeAt(0) - 65;
    const m = /^([A-F])[.):]/i.exec(t); if (m) return m[1].toUpperCase().charCodeAt(0) - 65;
    const at = options.findIndex(o => o.toLowerCase() === t.toLowerCase());
    return at;
  };
  const rawCorrect = Array.isArray(raw.correct) ? raw.correct : (raw.correct !== undefined && raw.correct !== null ? [raw.correct] : (raw.answer !== undefined ? [raw.answer] : []));
  const correct = [...new Set(rawCorrect.map(toIdx))];
  if (!correct.length || correct.some(i => !Number.isInteger(i) || i < 0 || i >= options.length)) throw new Error('bad correct indexes');
  if (correct.length > 3) throw new Error('too many correct');
  if (correct.length === 1 && options.length > 5) throw new Error('single needs 4-5 options');
  if (correct.length > 1 && options.length < 5) throw new Error('multiple needs 5+ options');
  const explanation = clean(raw.explanation);
  if (explanation.length < 25) throw new Error('explanation too short');
  let oxRaw = raw.optionExplanations;
  if (oxRaw && !Array.isArray(oxRaw) && typeof oxRaw === 'object') oxRaw = options.map((_, i) => oxRaw[i] ?? oxRaw[String.fromCharCode(65 + i)] ?? oxRaw[options[i]]);
  const ox = (Array.isArray(oxRaw) ? oxRaw : []).map(x => clean(x && typeof x === 'object' ? (x.explanation || x.reason || '') : x));
  if (ox.length !== options.length || ox.some(x => x.length < 5)) throw new Error('missing option explanations');
  if (BANNED.test(stem + explanation)) throw new Error('banned content');
  if (correct.length > 1) {
    const word = correct.length === 2 ? 'TWO' : 'THREE';
    if (!/choose\s+(two|three)/i.test(stem)) stem = stem.replace(/[\s.]*$/, '') + ` (Choose ${word}.)`;
  } else if (/choose\s+(two|three)/i.test(stem)) throw new Error('single answer but stem says choose two/three');

  // Task / domain
  let task = clean(raw.task);
  if (!TASKS.find(t => t[0] === task)) task = ctx.task || '';
  if (!task) task = ctx.domain ? TASKS.find(t => +t[0][0] === ctx.domain)[0] : '2.2';
  const d = +task[0] - 1;

  const lvl = ['easy', 'medium', 'hard'].includes(ctx.level) ? ctx.level : 'medium';
  const svc = matchServices(raw.services, stem + ' ' + options.join(' '));

  // Shuffle options so the model's positional bias is not learnable, unless the
  // explanations point at options by letter (then the mapping would be wrong).
  let o = options, a = correct, x = ox;
  const letterRef = LETTER_REF.test(explanation + ' ' + ox.join(' '));
  if (!letterRef) {
    const map = shuffleWithMap(options.length);
    o = map.map(i => options[i]); x = map.map(i => ox[i]);
    a = correct.map(c => map.indexOf(c)).sort((p, q) => p - q);
  }
  const id = 'a' + crypto.createHash('sha1').update(norm(stem)).digest('hex').slice(0, 11);
  return {
    id, s: stem, o, a, e: explanation, x,
    svc, topic: clean(raw.topic).slice(0, 60) || (TASKS.find(t => t[0] === task) || [])[1] || '',
    d, t: task, lvl, type: a.length > 1 ? 'multiple' : 'single'
  };
}

function validateAll(json, ctx) {
  const list = Array.isArray(json && json.questions) ? json.questions : Array.isArray(json) ? json : [];
  const good = [], rejected = [];
  const seen = new Set();
  for (const raw of list) {
    try {
      const q = validateQuestion(raw, ctx);
      if (seen.has(q.id)) throw new Error('duplicate in batch');
      seen.add(q.id); good.push(q);
    } catch (e) { rejected.push(e.message); }
  }
  return { good, rejected };
}

module.exports = { extractJson, validateAll, validateQuestion };
