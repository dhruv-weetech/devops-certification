# SAA-C03 Practice

A free, static practice site for the AWS Certified Solutions Architect – Associate (SAA-C03) exam.
It has 534 original scenario questions in the four exam domains, instant right/wrong feedback with explanations,
flashcards, a daily lesson, 65-question timed practice exams, analytics and a readiness report.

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
- `assets/styles.css` – styles with light and dark themes
- `assets/questions.js` – the question bank (`window.QUESTIONS`: `[question, options, correctIndexes, explanation]`)
- `vercel.json` – clean URLs, security and cache headers

## Notes
Questions are original practice items, not real exam content, and this project is not affiliated with AWS.
The readiness verdict is a study aid, not a prediction of an official score.
