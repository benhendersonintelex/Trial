# Assumptions and decisions

These are the choices made where the build prompt was open, or where it asked for something v1 should not do. Review them before rollout.

## Process and scope
1. **Build without a separate plan review.** The prompt asked for a short design plan before code. You asked me to go ahead, so the design is recorded here instead.
2. **14-day default**, with a flag from Day 21 (overrunning). Trial length can be set from 1 to 90 days per trial.
3. **Qualify gate.** A trial cannot advance from qualify unless the decision is recorded as Go. The database enforces this.
4. **Stage gate.** Advancing a stage is blocked while any required checklist item for the current stage is open. Moving back a stage is always allowed.
5. **Checklist content.** Taken from your process and the research. Required (*) items are a starting point. Edit them in the `templates` table.

## Data
6. **ACV replaces "estimated value".** The prompt lists both. One field, ACV in USD, is used for pipeline and won value.
7. **Applications list.** "All" was removed because it is not an application. "[Other]" became "Other". "Observations" appeared twice, so it is listed once. "Job Safety Analysis", "JSA (Partner App)" and "Job Safety Analysis (Emmanuel Build)" are kept as three separate values. Please check whether they should be merged.
8. **Trial types.** "Early Adopter" was added to the list (it is in your edited prompt).
9. **Attachments** are stored in a private Supabase Storage bucket. Downloads use links that expire after 5 minutes.
10. **Opportunity link** is a manual field. It must be https and on a salesforce.com or force.com host. A non-matching link can be saved only after ticking "Save anyway".

## Metrics
11. **Live** means an open trial in kick-off, check-in 1, check-in 2 or close-down.
12. **Completed** means Success, Partial success, Failed or No decision. Withdrawn is not completed.
13. **Success rate** = (Success + Partial success) divided by completed trials.
14. **At risk or overdue** counts open trials with an Amber or Red flag.
15. **Dashboard numbers** are calculated in one shared JavaScript module (`src/lib/metrics.js`) that uses the same health rules as the trial page. This keeps the rules in one place. A SQL view (`trial_summary`) is included for ad-hoc reporting. It is not the source for the dashboard.
16. **Health** is computed in the app from the thresholds in `src/lib/health.js`. Thresholds can be changed there.

## Deliberately not in v1
17. **No Salesforce integration.** As you asked, all Salesforce fields are entered manually.
18. **No email sending.** Email templates fill in from the record and are copied to Outlook. Sending from the app is open question 5.
19. **No reminder notifications.** Overdue and no-activity flags show in the app only. Email reminders would need a scheduled Supabase Edge Function. This can be added later.
20. **No admin screens.** Roles, lookups and templates are changed in the Supabase table editor or with SQL. A future version could add these screens.
21. **No Word export for the executive summary.** The summary can be downloaded as Markdown, or printed or saved as PDF from the browser. A Word export would need a document library in the browser or a server step.
22. **No customer portal, no automated usage tracking.** Usage is recorded manually with "Log customer activity now".
23. **Qualification scoring, resource hours, pipeline value per trial, reference pipeline dashboard, and extension approval workflow** are listed in the prompt's section 11 as options. They are not built. The data to support most of them is in place, so they can be added without a schema rewrite. Reference candidates are flagged on each trial.

## Security
24. **Role changes** are restricted to admins by a database trigger, so users cannot promote themselves.
25. **Viewers** can read but cannot write. This is enforced in the database, not only in the screens.
26. **The activity log** is readable by managers only.
27. **No passwords** are stored. The environment field is for a description of where a credential lives.

## Testing and verification status
28. **Logic tests (24)** cover stage gating, health flags, quality prompts and dashboard metrics. They run with Node's built-in test runner (`npm test`). They passed when this build was prepared.
29. **Not verified in this environment:** the UI has not been run in a browser, the React build has not been run, and the SQL has not been run against a live Supabase project. The environment used to prepare this build had no network access, so packages could not be installed. Run `npm install`, `npm test` and `npm run build`, then apply the migrations in a test project before loading real data.
30. **RLS** is covered by the manual script in `supabase/tests/rls_check.sql`. Run it once after setup.
