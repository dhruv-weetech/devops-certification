# Supabase setup — SAA-C03 Practice

This patch adds passwordless email OTP sign-in, cloud profiles, private per-user progress rows, and cross-browser/device synchronization. It keeps the existing question bank and study screens.

## 1. Create a Supabase project

1. Create a project at https://supabase.com/dashboard.
2. Open **Project Settings → API** (or **API Keys** in the current dashboard).
3. Copy the **Project URL** and the browser-safe **anon / publishable key**.
4. Add the Project URL and Publishable key as Vercel Environment Variables (see the Vercel section below). Do not create or commit `assets/supabase-config.js` manually.



The anon/publishable key is designed to be exposed in browser code. **Never use the `service_role`, secret, or database password in this file or commit it to GitHub.** Database access is protected by the RLS policies in the SQL script.

## 2. Create the database tables and avatar bucket

1. In Supabase, open **SQL Editor → New query**.
2. Paste the complete contents of `supabase-schema.sql` and run it.
3. Confirm that `profiles` and `user_progress` tables exist and the `avatars` Storage bucket exists.

The SQL enables Row Level Security and restricts each signed-in user to their own profile, progress row, and avatar folder.

## 3. Enable email OTP (not magic-link-only)

1. Open **Authentication → Sign In / Providers → Email** and make sure email sign-in is enabled.
2. Open **Authentication → Email Templates** and edit the Magic Link template.
3. Use the OTP token variable `{{ .Token }}` in the email body (for example: `Your SAA-C03 Practice verification code is: {{ .Token }}`). Do not leave the template configured only with `{{ .ConfirmationURL }}`, because this app asks users to enter a numeric code.
4. Configure SMTP under **Project Settings → Authentication / SMTP Settings** before production. The built-in email sender has strict rate limits and is intended for testing.
5. In **Authentication → URL Configuration**, set the Site URL to your deployed website URL. Add local development URLs if you use them.

The app calls Supabase `signInWithOtp` and `verifyOtp` with email verification type `email`. Supabase may apply its configured resend/rate limits; users should wait before requesting another code.

## 4. Configure Vercel Environment Variables

In Vercel → Project → Settings → Environment Variables, add these exact names:

- `SUPABASE_URL` = your Supabase Project URL (`https://your-project-ref.supabase.co`)
- `SUPABASE_ANON_KEY` = your Supabase Publishable key (`sb_publishable_...`) or legacy `anon` key

Select Production (and Preview/Development if needed). The Vercel build script reads these variables and generates `assets/supabase-config.js`. That generated file is excluded from GitHub by `.gitignore`. It is normal for the Publishable key to be visible in browser requests; never use a Supabase Secret/service-role key here.

In Vercel → Settings → Build & Development Settings, use:
- Framework Preset: Other
- Build Command: `npm run build`
- Output Directory: `.`
- Install Command: leave the default

The repository must contain `package.json`, `scripts/generate-supabase-config.js`, and `.gitignore`. Delete any old committed `assets/supabase-config.js`. Redeploy after saving the environment variables.

## 5. Deploy the patch

Copy the files from the update ZIP into the same paths in your existing repository, preserving `assets/questions.js` and `vercel.json`. The ZIP includes the updated app/styles, 15 anime portrait assets, and the Vercel build files:

- `index.html`
- `assets/app.js`
- `assets/styles.css`
- `assets/avatars/*.webp` (15 illustrated anime portraits)
- `package.json`, `.gitignore`, and `scripts/generate-supabase-config.js`
- `supabase-schema.sql` (new setup script)
- `SUPABASE-SETUP.md` (this guide)

Commit and deploy. Do not commit the generated `assets/supabase-config.js`. The page loads Supabase JS v2 from jsDelivr, so the browser needs internet access to that CDN as well as your Supabase project.

## 6. First sign-in and moving existing progress

1. Enter a display name and choose one of the 15 anime-inspired emoji avatars, or upload a PNG/JPG/WebP image (up to 2 MB).
2. Enter an email address and verify the six-digit code.
3. If this email already has a profile, the app restores the cloud profile and saved study progress. If this browser also had separate local progress, it is kept as a local backup key (`saa-c03-v1-pre-cloud-backup`) before cloud data is loaded.
4. If the browser has anonymous progress but the cloud account has no progress yet, the app asks whether to migrate that browser progress to the account.
5. Sign in with the same verified email from Brave, Chrome, Incognito, or another device to restore the same cloud profile and learning data.

Normal browser sessions remain signed in using Supabase's browser session storage. Incognito has separate storage and will ask the user to verify again; after verification it loads the same cloud account. Closing an Incognito window usually clears its session.

## 7. What is synchronized

- Answer selections and question progress (`ans`)
- Practice exam scores/history (`mocks`)
- Learning day/streak history (`days`)
- Daily lesson selection (`daily`)
- Profile name and selected avatar / uploaded avatar URL

The app writes a local browser copy immediately and queues cloud progress updates shortly after each save. A sync status is shown in the sidebar. If a cloud write fails, the browser copy remains and the sidebar indicates the sync problem; revisit the site while signed in to retry after resolving the issue.

## 8. Security and operational notes

- Only use the anon/publishable key in the frontend. Never put a Supabase secret or service-role key in GitHub.
- Keep the provided RLS policies enabled. Do not make `user_progress` publicly readable.
- Avatar images are stored in a public bucket so their image URLs can render without signing in; uploads and object changes are restricted to each user's UUID folder. Do not upload sensitive/private images.
- The browser-side app cannot guarantee a write if the browser is closed while an update is still pending. Wait for the sidebar to show **Synced to cloud** before closing after important work.
- This is a static frontend; no server-side secret is required. For production, configure a custom SMTP provider and test OTP delivery, RLS, profile restore, and progress migration on a staging project first.


## OTP-only email flow and redirect troubleshooting

This application uses Supabase `signInWithOtp()` and `verifyOtp({ email, token, type: 'email' })`.
It expects a six-digit email code, not a confirmation link.

1. In Supabase, open **Authentication → Email Templates → Magic Link**.
2. Set the email subject to something like `Your SAA-C03 Practice sign-in code`.
3. Replace the email body with a message that includes the numeric token, for example:

   ```html
   <h2>Your sign-in code</h2>
   <p>Enter this code in SAA-C03 Practice to continue:</p>
   <h1>{{ .Token }}</h1>
   <p>This code expires according to your Supabase OTP expiry setting.</p>
   ```

4. Make sure the template uses `{{ .Token }}` and does not rely only on `{{ .ConfirmationURL }}`.
5. In **Authentication → URL Configuration**, set **Site URL** to your deployed Vercel URL, for example `https://dhruv-certification.vercel.app`.
6. Add that same production URL under **Redirect URLs** (and add any Vercel Preview or local development URLs only if you actually use them).
7. The app now passes the current website origin as `emailRedirectTo` when requesting or resending a code. This prevents fallback email links from defaulting to `http://localhost:3000`, but the OTP-only template is still required for the intended numeric-code experience.

If a message still arrives with a **Confirm your email address** link and no six-digit code, the Supabase email template being used is still a link-based confirmation template. Update the relevant template in Supabase and request a fresh code; old emails may contain expired links and should not be reused.

The app's OTP input accepts exactly six digits and verifies them using Supabase email OTP verification (`type: 'email'`). Supabase controls token expiry and resend throttling. Do not disable expiry or rate limits to work around an expired code.
