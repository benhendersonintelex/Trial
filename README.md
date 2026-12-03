# Trial Tracker

A web app for pre-sales managers and pre-sales consultants (PSCs) to see every customer trial, and to run each one through a standard runbook: qualify, plan, set up, kick-off, two check-ins, close-down, outcome.

- **Frontend:** React and Vite
- **Data and sign-in:** Supabase (Postgres, email sign-in, Row Level Security, private file storage)
- **Hosting:** GitHub for source, Vercel or Netlify for the site

Design decisions and open points are in [ASSUMPTIONS.md](ASSUMPTIONS.md). Read it before rollout.

## What is in the box
```
src/
  lib/          rules and calculations (stage gate, health, metrics, summaries) with tests
  pages/        Login, Dashboard, Trials, TrialForm, TrialDetail
  components/   shared UI
supabase/
  migrations/   run these in order: 0001 to 0006
  seed/         optional demo data (20 trials)
  tests/        manual row-level security check
docs/           one-page guides for PSCs and the PSM
```

## 1. Create the Supabase project
1. At supabase.com, create a project. Pick the region closest to your team.
2. In the dashboard, open **SQL Editor**. Paste and run each file in `supabase/migrations/` **in order**: `0001_schema.sql`, `0002_functions_triggers.sql`, `0003_rls.sql`, `0004_storage.sql`, `0005_reference_data.sql`, `0006_reporting_views.sql`.
3. Open **Authentication, then Providers** and confirm **Email** is enabled. The app uses email sign-in links (no passwords).
4. Open **Authentication, then URL Configuration**. Set **Site URL** to your deployed address (for local work, `http://localhost:5173`). Add the same address to **Redirect URLs**.

## 2. Make yourself a manager
1. Start the app once (see section 3) and sign in with your work email. This creates your profile.
2. In the SQL Editor, run (use your email):
   ```sql
   update profiles set role = 'manager' where email = 'you@yourcompany.com';
   ```
   Roles are `admin`, `manager`, `psc` and `viewer`. Give admin only to people who should manage roles and lookups. Create the first admin the same way.
3. Each PSC signs in once, which creates their profile. Set their role to `psc` (the default).

## 3. Run locally
```bash
cp .env.example .env.local        # then fill in the two values
npm install
npm test                          # logic tests
npm run dev                       # http://localhost:5173
```
Get the values from Supabase: **Project Settings, then API**. Use the **anon public** key only. Never put the `service_role` key in this app.

Optional demo data: after you have signed in once, run `supabase/seed/demo_trials.sql` in the SQL Editor. Remove it later with `delete from trials where sf_opportunity_name like 'DEMO %';`.

## 4. Check row-level security
Open `supabase/tests/rls_check.sql` and follow the steps in its header. Run it once with two PSC accounts. Each check has an expected result.

## 5. Put it on GitHub
```bash
git init
git add .
git commit -m "Trial tracker v1"
git branch -M main
git remote add origin https://github.com/<you>/trial-tracker.git
git push -u origin main
```
The included `.github/workflows/ci.yml` runs the tests and the build on each push.

## 6. Host it
**Vercel (recommended):** Import the GitHub repository. Framework preset **Vite**. Add two environment variables, `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Deploy. `vercel.json` handles page refreshes.

**Netlify:** Import the repository. Build command `npm run build`, publish directory `dist`. Add the same two variables. `public/_redirects` handles page refreshes.

After the first deploy, put the live address into the Supabase **Site URL** and **Redirect URLs** (section 1, step 4).

GitHub Pages is not recommended for this app, because it does not support the page-refresh routing used here without extra work.

## Using the app
See `docs/PSC_guide.md` and `docs/PSM_guide.md`.

## Adjusting the process
- **Checklist items and email templates:** the `templates` table (Supabase table editor). New trials get the checklist at the time they are created. Existing trials keep their checklist.
- **Applications, capabilities and outcome reasons:** the `lookups` table.
- **Health thresholds** (idle days, overdue tolerance, overrun day): the `THRESHOLDS` object in `src/lib/health.js`. These are enforced in the app, not the database.
- **Stage rules:** the stage gate in `supabase/migrations/0002_functions_triggers.sql` and the matching check in `src/lib/stages.js`. Change both.

## Known limits (v1)
Listed in full in ASSUMPTIONS.md. In short: no Salesforce sync, no email sending, no reminder notifications, no admin screens (use the table editor), no Word export of the summary (Markdown and print-to-PDF are provided).

## Troubleshooting
- **"No profile found for this account":** the profile was not created. Check that `0002_functions_triggers.sql` ran, and that the `on_auth_user_created` trigger exists on `auth.users`.
- **"Cannot advance from ...":** a required checklist item for the current stage is still open. Tick it, or record the qualify decision as Go.
- **Edits fail for a PSC on someone else's trial:** this is intended. Ask the PSC owner or a manager.
- **Login link does not open the app:** check the Site URL and Redirect URLs in Supabase (section 1, step 4).
- **Blank page after deploy:** the environment variables were not set in the hosting provider before the build.
