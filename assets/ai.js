/* Browser-side helpers for AI question generation. No secrets here: the browser only talks to /api/generate. */
(function () {
  var STOP = new Set('about above after again also another because before being between could does each from have into more most other should than that their them then there these they this those through under what when where which while will with would your must needs need company application solutions architect architects following which what'.split(' '));
  function tokens(text) {
    var set = new Set();
    String(text || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).forEach(function (w) { if (w.length > 3 && !STOP.has(w)) set.add(w); });
    return set;
  }
  function jaccard(a, b) {
    if (!a.size || !b.size) return 0;
    var i = 0; a.forEach(function (x) { if (b.has(x)) i++; });
    return i / (a.size + b.size - i);
  }
  var statusCache = null;
  function status(force) {
    if (statusCache && !force) return statusCache;
    statusCache = fetch('/api/generate', { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (j) { return { available: !!j.available, providers: j.providers || [], dailyLimit: j.dailyLimit || 20, batch: j.batch || 3 }; })
      .catch(function () { return { available: false, providers: [], dailyLimit: 20, batch: 3, offline: true }; });
    return statusCache;
  }
  // Returns {ok:true, questions, provider, remainingToday} or {ok:false, kind, message, retryAfter}
  function generate(params, token) {
    var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 58000);
    return fetch('/api/generate', {
      method: 'POST', signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + (token || '') },
      body: JSON.stringify(params)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.ok && Array.isArray(j.questions)) return { ok: true, questions: j.questions, provider: j.provider, remainingToday: j.remainingToday, dailyLimit: j.dailyLimit };
        return { ok: false, kind: j.error || (r.status === 404 ? 'unconfigured' : 'unavailable'), message: j.message || 'AI generation is unavailable right now.', detail: j.detail || '', retryAfter: j.retryAfter || 0, scope: j.scope, detail: j.detail || '' };
      });
    }).catch(function (e) {
      return { ok: false, kind: 'unavailable', message: e && e.name === 'AbortError' ? 'The AI provider took too long to respond.' : 'Could not reach the AI service.' };
    }).then(function (res) { clearTimeout(timer); return res; });
  }
  window.SAA_AI = { tokens: tokens, jaccard: jaccard, status: status, generate: generate };
})();
