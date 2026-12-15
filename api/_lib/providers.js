'use strict';
// Free / open-source LLM providers. Keys are read from server environment variables only.
// Every provider is optional: the chain uses whichever ones have credentials configured.
const env = k => (process.env[k] || '').trim();

function httpError(msg, status, extra) { const e = new Error(msg); e.status = status; Object.assign(e, extra); return e; }

async function post(url, headers, body, ms) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: ac.signal });
    const text = await r.text();
    let data = null; try { data = JSON.parse(text); } catch (e) { /* non-JSON error page */ }
    if (!r.ok) {
      const msg = (data && (data.error && (data.error.message || data.error) || data.message)) || text.slice(0, 200) || ('HTTP ' + r.status);
      const ra = Number(r.headers.get('retry-after'));
      throw httpError(typeof msg === 'string' ? msg : JSON.stringify(msg), r.status, { retryAfter: ra > 0 ? ra : 0 });
    }
    return data;
  } catch (e) {
    if (e.name === 'AbortError') throw httpError('provider timed out', 504);
    throw e;
  } finally { clearTimeout(timer); }
}

const openAiStyle = (url, key, model, jsonMode, extraHeaders) => async (system, user, ms, maxTokens) => {
  const body = { model, temperature: 0.8, max_tokens: maxTokens || 3000, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] };
  if (jsonMode) body.response_format = { type: 'json_object' };
  const d = await post(url, { Authorization: 'Bearer ' + key, ...extraHeaders }, body, ms);
  const text = d && d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content;
  if (!text) throw httpError('empty completion', 502);
  return text;
};

function build() {
  const list = [];
  if (env('GEMINI_API_KEY')) {
    // Google AI Studio free tier. Model names change often: override with GEMINI_MODELS (comma separated).
    const models = (env('GEMINI_MODELS') || 'gemini-3.5-flash-lite,gemini-3.8-flash').split(',').map(s => s.trim()).filter(Boolean);
    for (const m of models) list.push({
      id: 'gemini:' + m, label: 'Google Gemini', model: m,
      async call(system, user, ms, maxTokens) {
        const d = await post(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`,
          { 'x-goog-api-key': env('GEMINI_API_KEY') },
          { systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { temperature: 0.8, responseMimeType: 'application/json', maxOutputTokens: 6000 } }, ms);
        const parts = d && d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts;
        const text = parts && parts.map(p => p.text || '').join('');
        if (!text) throw httpError('empty completion' + (d && d.promptFeedback ? ' (blocked)' : ''), 502);
        return text;
      }
    });
  }
  if (env('GROQ_API_KEY')) {
    // Groq limits are per model, so several models multiply the free allowance. Override with GROQ_MODELS (or the older GROQ_MODEL).
    const models = (env('GROQ_MODELS') || env('GROQ_MODEL') || 'llama-3.3-70b-versatile,openai/gpt-oss-120b,llama-3.1-8b-instant').split(',').map(x => x.trim()).filter(Boolean);
    for (const m of models) list.push({ id: 'groq:' + m, label: 'Groq', model: m, call: openAiStyle('https://api.groq.com/openai/v1/chat/completions', env('GROQ_API_KEY'), m, true) });
  }
  if (env('OPENROUTER_API_KEY')) {
    // "openrouter/free" is OpenRouter's router across currently-free models ($0 per token).
    const m = env('OPENROUTER_MODEL') || 'openrouter/free';
    list.push({ id: 'openrouter:' + m, label: 'OpenRouter (free models)', model: m, call: openAiStyle('https://openrouter.ai/api/v1/chat/completions', env('OPENROUTER_API_KEY'), m, false, { 'X-Title': 'SAA-C03 Practice' }) });
  }
  if (env('CLOUDFLARE_API_TOKEN') && env('CLOUDFLARE_ACCOUNT_ID')) {
    // Workers AI free allowance: 10,000 neurons/day (a few dozen small calls). OpenAI-compatible endpoint.
    const m = env('CLOUDFLARE_MODEL') || '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
    list.push({ id: 'cloudflare:' + m, label: 'Cloudflare Workers AI', model: m, call: openAiStyle(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(env('CLOUDFLARE_ACCOUNT_ID'))}/ai/v1/chat/completions`, env('CLOUDFLARE_API_TOKEN'), m, false) });
  }
  if (env('CUSTOM_AI_BASE_URL') && env('CUSTOM_AI_MODEL')) {
    // Any OpenAI-compatible endpoint: self-hosted Ollama / vLLM / LM Studio behind a public URL,
    // Cloudflare Workers AI OpenAI-compatible endpoint, Hugging Face router, etc.
    const base = env('CUSTOM_AI_BASE_URL').replace(/\/+$/, '');
    list.push({ id: 'custom:' + env('CUSTOM_AI_MODEL'), label: 'Custom / self-hosted', model: env('CUSTOM_AI_MODEL'), call: openAiStyle(base + '/chat/completions', env('CUSTOM_AI_KEY') || 'none', env('CUSTOM_AI_MODEL'), env('CUSTOM_AI_JSON_MODE') === '1') });
  }
  // Optional ordering: AI_PROVIDER_ORDER="groq,gemini,openrouter,custom"
  const order = env('AI_PROVIDER_ORDER').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  if (order.length) list.sort((a, b) => {
    const ia = order.indexOf(a.id.split(':')[0]), ib = order.indexOf(b.id.split(':')[0]);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });
  return list;
}

module.exports = { build, httpError };
