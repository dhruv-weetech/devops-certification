# Supabase setup — SAA-C03 Practice

This setup uses Supabase anonymous sessions for direct dashboard access, plus cloud profiles and per-session progress rows. The welcome screen collects an email address as a profile detail but does not verify it. Anonymous sessions are device/browser-specific and do not provide cross-device account recovery.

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

The SQL enables Row Level Security and restricts each signed-in user to their own profile, progress row, and avatar folder. The `profiles` table stores the entered email, display name, selected avatar, login method, and last login timestamp. Supabase Auth separately stores the authentication user ID and anonymous-session metadata.

## 3. Enable anonymous sign-in (OTP is not used)

1. Open **Authentication → Sign In / Providers** and enable **Anonymous Sign-Ins**.
2. Keep the `authenticated` table and storage policies from the schema. Supabase anonymous users use the authenticated database role, while each session has its own user ID.
3. Run the updated `supabase-schema.sql` in the SQL Editor. It adds any missing `email`, `login_method`, and `last_login_at` columns to existing profiles.

The app calls `signInAnonymously()` after the visitor enters an email address. No email is sent and no OTP or confirmation link is required. The email is stored as an unverified profile field.

## Legacy OTP setup (not required for this version)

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
2. Complete the welcome profile and enter an email address. The app creates an anonymous session and opens the dashboard directly.
3. The email is stored as an unverified profile detail and in the anonymous user's user metadata. Supabase Auth will show the user ID, creation/last-sign-in timestamps, anonymous status, and metadata; its actual Auth email field remains empty because this is not email/password authentication. A new anonymous session gets its own profile and progress record; it does not look up an existing profile by email. If this browser also had separate local progress, it is kept as a local backup key (`saa-c03-v1-pre-cloud-backup`) before cloud data is loaded.
4. If the browser has anonymous progress but the cloud account has no progress yet, the app asks whether to migrate that browser progress to the account.
5. The anonymous session persists in the same browser profile. Another browser, Incognito window, or device creates a separate session and cannot restore this progress automatically. Use Export progress / Import progress to move data manually.

Normal browser sessions remain signed in using Supabase's browser session storage. Incognito and other devices have separate anonymous sessions. Closing or clearing browser storage may lose access to that anonymous session, so export progress regularly if it matters.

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
- This is a static frontend; no server-side secret is required. For production, test anonymous sign-in, RLS, profile creation, and progress sync on a staging project first. Consider CAPTCHA / abuse protection because anonymous sessions do not prove email ownership.


## OTP-only email flow and redirect troubleshooting

The current application bypasses email OTP and uses Supabase anonymous sign-in. The legacy OTP troubleshooting notes below apply only if you intentionally restore the old email verification flow.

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
