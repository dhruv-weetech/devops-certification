# Free AI question generation — setup

AI generation is **optional**. Without it the site works exactly as before (bank questions, flashcards, mocks) and the AI buttons fall back to your saved AI questions or the bank.

No paid plan is needed. You only add a **free API key** as a Vercel environment variable. Keys are read by `api/generate.js` on the server and are never sent to the browser. No database change is required: generated questions are stored in each learner's existing progress record.

## 1. Pick at least one provider (all have free tiers; limits change, so check the links)

| Provider | Variable | Notes (checked December 2026) |
|---|---|---|
| Google Gemini (AI Studio) | `GEMINI_API_KEY` | Free tier, no card. Flash-Lite models have the most generous free limits (reported ~15 requests/min, ~500/day); the larger Flash model is far lower (reported ~20/day). Google may use free-tier prompts to improve its products — we send only exam-topic prompts, never learner data. Key: https://aistudio.google.com/apikey · Limits: https://ai.google.dev/gemini-api/docs/rate-limits |
| Groq | `GROQ_API_KEY` | Free plan, no card, open-source models (default `llama-3.3-70b-versatile`). Limits are per model and have been changing; see the console. https://console.groq.com/docs/rate-limits |
| OpenRouter | `OPENROUTER_API_KEY` | Models whose id ends in `:free` cost $0 per token; default `openrouter/free`. Without purchased credits: 20 requests/min and **50 requests/day** shared by the whole site. https://openrouter.ai/docs/limits |
| Cloudflare Workers AI | `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` (optional `CLOUDFLARE_MODEL`, default `@cf/meta/llama-3.3-70b-instruct-fp8-fast`) | 10,000 free "neurons" per day — roughly a few dozen small calls a day, so use it as a backup. Token needs the *Workers AI* permission. https://developers.cloudflare.com/workers-ai/platform/pricing/ |
| Mistral / self-hosted / other | `CUSTOM_AI_BASE_URL`, `CUSTOM_AI_MODEL`, optional `CUSTOM_AI_KEY` | Any OpenAI-compatible server (Ollama, vLLM, LM Studio, Cloudflare Workers AI, Hugging Face router). It must be reachable from Vercel over HTTPS (Ollama on your laptop is not, unless tunnelled). Set `CUSTOM_AI_JSON_MODE=1` if the server supports `response_format: json_object`. |

Recommended start: **Gemini + Groq** (two independent free quotas). The server tries providers in order and skips any that are rate-limited.

Optional overrides: `GEMINI_MODELS` (comma list, default `gemini-3.5-flash-lite,gemini-3.8-flash`), `GROQ_MODELS` (comma list; default `llama-3.3-70b-versatile,openai/gpt-oss-120b,llama-3.1-8b-instant` — Groq limits are per model, so the server falls through them), `AI_BATCH` (questions per provider call, default 3), `OPENROUTER_MODEL`, `AI_PROVIDER_ORDER` (e.g. `groq,gemini`). Model names are retired often: if the logs show 404 for a model, set the variable to a current free model id from the provider's docs.

## 2. Add the variables in Vercel
Project → Settings → Environment Variables → add the keys above (Production, and Preview if you want) → **Redeploy**. Existing `SUPABASE_URL` / `SUPABASE_ANON_KEY` stay as they are. Build settings do not change (`npm run build`, output directory `.`); Vercel automatically deploys the `api/` folder as a serverless function.

## 3. Verify
Open `https://YOUR-SITE/api/generate` — it should show `{"available":true,"providers":[...]}` (no keys are shown). In the app: Practice → *AI-generated questions* → **Generate new**.

## Usage limits (honest summary)
- Free tiers are **not unlimited**. The site is shared, so all learners draw on the same provider quota.
- Per learner the server allows `AI_DAILY_LIMIT` requests/day (default 30, each up to 3 questions; set AI_BATCH up to 5) and `AI_PER_MINUTE_LIMIT` per minute (default 4); `AI_GLOBAL_DAILY_LIMIT` (default 400) is a per-server-instance safety cap. These counters live in server memory, so they are best-effort; the provider's own limit is the hard cap.
- Requests are accepted only from learners with a valid Supabase session (verified server-side).
- When a limit is hit, learners see a friendly message and get their saved AI questions or bank questions instead.
- Each learner keeps up to 200 AI questions (oldest correctly-answered ones are pruned first).

## Question quality and originality
The prompt forbids copying real or leaked exam questions, requires scenario style, per-option explanations and no letter references. The server rejects malformed questions, shuffles options, removes near-duplicates of the bank and of saved AI questions, and links to AWS documentation for the detected services. LLMs can still be wrong: learners can press **Report a problem** to hide a question.

## Troubleshooting
If generation falls back to the bank, the notice ends with *Details: …* showing the provider's HTTP status/message (never keys). Typical causes: `401/403` bad key; `404`/`400` model retired (set `GROQ_MODELS` / `GEMINI_MODELS`); `413` or `429` tokens-per-minute/daily limit (wait, lower `AI_BATCH`, or add a second provider). Full logs: Vercel → Deployments → Functions → `/api/generate`.
