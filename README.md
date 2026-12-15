# SAA-C03 Practice

A free practice site for the AWS Certified Solutions Architect – Associate (SAA-C03) exam with two question sources:

- **Source A – question bank:** 534 original scenario questions in the four exam domains (`assets/questions.js`, unchanged).
- **Source B – AI-generated questions (optional):** original scenario questions created on demand by a *free-tier* LLM through a server-side endpoint (`api/generate.js`). See **AI-SETUP.md**. Free tiers have usage limits; when they are reached or AI is not configured, practice falls back to the bank and your saved AI questions.

Practice modes: bank, AI, mixed, weak topics, random and 65-question timed mock exams. Also: spaced-repetition flashcards, a personalised daily session, domain/topic/service analytics, an exam-readiness score and recommendations.

## How progress is saved
The welcome screen asks for a name, avatar and email address, then opens the dashboard without sending an OTP or verifying the email. Supabase anonymous authentication creates a browser-specific session for cloud storage. The email is only an unverified profile label; it is not an account recovery credential. Different browsers/devices get separate sessions. Use **Export progress** and **Import progress** to move data between devices. Clearing browser data may make an anonymous session inaccessible.

## Deploy on Vercel
1. Push this folder to a new GitHub repository (the files must be at the repository root).
2. In Vercel choose **Add New → Project** and import the repository.
3. Framework Preset: **Other**. Leave Build Command and Output Directory empty, then click **Deploy**.

Or with the CLI: `npm i -g vercel`, then run `vercel --prod` in this folder.

## Project layout
- `index.html` – page shell
- `assets/app.js` – app logic (no dependencies)
- `assets/catalog.js` – exam domains, task statements and AWS services (shared by browser and server)
- `assets/ai.js` – browser helpers for AI generation (no secrets)
- `api/generate.js`, `api/_lib/*` – Vercel serverless endpoint that calls free LLM providers; keys stay in Vercel environment variables
- `AI-SETUP.md` – free AI provider setup
- `assets/styles.css` – styles with light and dark themes
- `assets/questions.js` – the question bank (`window.QUESTIONS`: `[question, options, correctIndexes, explanation]`)
- `vercel.json` – clean URLs, security and cache headers

## Notes
AI-generated questions can contain mistakes: always check explanations against the AWS documentation (links are shown). Questions are original practice items, not real exam content, and this project is not affiliated with AWS.
The readiness verdict is a study aid, not a prediction of an official score.
