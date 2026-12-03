-- 0005: lookups (applications, capabilities, outcome reasons) and templates (checklist and email).
-- Edit these in the Supabase table editor, or change this file and re-run the inserts.

insert into lookups (type, value, sort_order)
select 'application', v, ord
from unnest(array[
  'Incident Management', 'Observations', 'SIF Control Assessments', 'ACTS', 'ASAP Management (Aviation)',
  'Fatigue Report (Aviation)', 'Investigations (Aviation)', 'Safety Assurance (Aviation)',
  'Safety Risk Management (Aviation)', 'Comet (Root Cause Analysis Partner)', 'Action Plans',
  'Air Emissions Management (Custom)', 'Asset Manager', 'Audit management', 'Behaviour Based Safety',
  'APQP & PPAP Manager', 'Exposure Tracker', 'Health Screening', 'Integrated Alarms', 'Project Management',
  'Refrigerant Management', 'Safety Engagement', 'Shipping, Receiving & Inspection', 'Vaccine Management',
  'CDP - Reporting Framework', 'Public Access Form', 'Bulletins', 'Case Management', 'Cause Analysis',
  'Claims Management', 'Compliance Tracking', 'Corrective Action Reporting', 'Customer Complaints Reporting',
  'Document Control', 'EHS Incident Management', 'Emergency Response', 'Emission Factor Library',
  'Enhesa Gateway', 'ESG – Corporate Reporting', 'ESG - Programs', 'ESRS', 'FLHA (Partner App)', 'FMEA',
  'Global Risk Management (Partner App)', 'Governance Indicators', 'GRI - Reporting Framework', 'Inspections',
  'Job Safety Analysis', 'JSA (Partner App)', 'Management of Change', 'Material Database', 'Matrix Setup',
  'Meetings Management', 'Monitoring and Measurement', 'Nonconformance Reporting', 'Notice of Violations',
  'Occupational Health', 'Operational Risk Management', 'Permit to Work', 'Permits Management',
  'Process Hazard Analysis', 'Product Management', 'QR Codes', 'Social Indicators',
  'Supplier Relationship Management', 'Toolbox Talks', 'Training Management', 'Training Management - MARCOM Content',
  'Training Management - Quiz Builder', 'Waste Management', 'Water Quality Management', 'Communications Management',
  'Enterprise Risk Register', 'Environmental Objectives', 'Industrial Hygiene', 'Legal and Other', 'SDS Library',
  'EhsAI', 'Injury & Illness Management', 'Intelex Essentials', 'Snowflake Data Lake Integration',
  'Job Safety Analysis (Emmanuel Build)', 'SiteView', 'Other'
]) with ordinality as t(v, ord)
on conflict (type, value) do nothing;

insert into lookups (type, value, sort_order)
select 'capability', v, ord
from unnest(array[
  'Integration', 'Reporting', 'Automation', 'Security', 'Data migration', 'AI features', 'Mobile', 'APIs',
  'Input AI', 'insight AI', 'Intelex Analytics'
]) with ordinality as t(v, ord)
on conflict (type, value) do nothing;

insert into lookups (type, value, sort_order)
select 'outcome_reason', v, ord
from unnest(array[
  'Feature gap', 'Price', 'Timing', 'Champion left', 'Competitor chosen', 'Technical issue',
  'Security or legal delay', 'Customer priorities changed', 'Other'
]) with ordinality as t(v, ord)
on conflict (type, value) do nothing;

-- Runbook checklist. Copied onto every new trial. Items marked required block stage advance.
insert into templates (type, stage, label, required, assignee, sort_order) values
  ('checklist', 'qualify', 'Business problem and the cost of not solving it captured', true, 'PSC', 10),
  ('checklist', 'qualify', 'Decision maker and champion identified; authority confirmed', true, 'PSC', 20),
  ('checklist', 'qualify', 'Decision date and buying process understood', true, 'PSC', 30),
  ('checklist', 'qualify', 'Success criteria drafted and sent to the customer', true, 'PSC', 40),
  ('checklist', 'qualify', 'Qualify decision recorded (Go, Not ready or Decline)', true, 'PSC', 50),

  ('checklist', 'agree_plan', 'Mutual Action Plan created (tasks, owner on each side, dates)', true, 'PSC', 10),
  ('checklist', 'agree_plan', 'Plan sent to the customer and verbally confirmed (record who and when)', true, 'PSC', 20),
  ('checklist', 'agree_plan', 'Trial length and check-in dates agreed', true, 'PSC', 30),
  ('checklist', 'agree_plan', 'Customer resources named (technical, business, executive sponsor)', true, 'PSC', 40),

  ('checklist', 'setup', 'Environment provisioned and tested', true, 'PSC', 10),
  ('checklist', 'setup', 'Test accounts and data loaded', true, 'PSC', 20),
  ('checklist', 'setup', 'Integrations and prerequisites confirmed', false, 'PSC', 30),
  ('checklist', 'setup', 'Security, NDA and data processing paperwork status updated', true, 'PSC', 40),
  ('checklist', 'setup', 'Access sent to the customer and login confirmed', true, 'PSC', 50),

  ('checklist', 'kickoff', 'Agenda sent in advance', false, 'PSC', 10),
  ('checklist', 'kickoff', 'Business problem and success criteria walked through and confirmed', true, 'PSC', 20),
  ('checklist', 'kickoff', 'Roles, timeline and check-in dates reconfirmed', true, 'PSC', 30),
  ('checklist', 'kickoff', 'First-week tasks for the customer agreed', false, 'PSC', 40),
  ('checklist', 'kickoff', 'Kick-off notes saved and sent', false, 'PSC', 50),

  ('checklist', 'checkin_1', 'Usage data checked before the call (logins, key feature use)', false, 'PSC', 10),
  ('checklist', 'checkin_1', 'Questions logged: captured, answered or owed (with owner)', true, 'PSC', 20),
  ('checklist', 'checkin_1', 'Early feedback captured in the Feedback tab', true, 'PSC', 30),
  ('checklist', 'checkin_1', 'Blockers raised with owner and date', false, 'PSC', 40),
  ('checklist', 'checkin_1', 'Success criteria progress updated', true, 'PSC', 50),

  ('checklist', 'checkin_2', 'Each success criterion scored', true, 'PSC', 10),
  ('checklist', 'checkin_2', 'Scope changes agreed in writing (if any)', false, 'PSC', 20),
  ('checklist', 'checkin_2', 'Customer internal stakeholders engaged; missing ones identified', false, 'PSC', 30),
  ('checklist', 'checkin_2', 'Preliminary value story drafted', true, 'PSC', 40),

  ('checklist', 'closedown', 'Results against each success criterion presented', true, 'PSC', 10),
  ('checklist', 'closedown', 'Structured feedback captured in the Feedback tab', true, 'PSC', 20),
  ('checklist', 'closedown', 'Customer decision and next step confirmed', true, 'PSC', 30),
  ('checklist', 'closedown', 'Executive impact summary produced', true, 'PSC', 40),
  ('checklist', 'closedown', 'Outcome recorded and handed over to the AE', false, 'PSC', 50);

-- Email templates. {{placeholders}} are filled from the trial record in the app.
insert into templates (type, label, subject, body, sort_order) values
  ('email', 'Mutual Action Plan', 'Trial plan for {{account}}: {{opportunity}}',
   'Hi {{contact}},

Thank you for agreeing to the trial. Attached is the Mutual Action Plan that sets out the tasks, owners and dates on both sides.

The trial runs for {{length}} days from {{start_date}} to {{end_date}}. Please reply to confirm this is right, or tell me what is missing.

Best regards,
{{psc}}', 10),
  ('email', 'Kick-off invite', 'Kick-off: {{account}} trial',
   'Hi {{contact}},

Looking forward to our kick-off. We will confirm the success criteria, roles and timeline, and agree the first tasks.

Best regards,
{{psc}}', 20),
  ('email', 'Check-in 1 invite', 'Check-in 1: {{account}} trial',
   'Hi {{contact}},

Our first check-in is to answer questions and hear early feedback. Please send any questions beforehand if that is easier.

Best regards,
{{psc}}', 30),
  ('email', 'Check-in 2 invite', 'Check-in 2: {{account}} trial',
   'Hi {{contact}},

This check-in looks at progress against the success criteria and the value you are seeing so far.

Best regards,
{{psc}}', 40),
  ('email', 'Close-down session invite', 'Close-down session: {{account}} trial',
   'Hi {{contact}},

We are coming to the end of the trial. In the close-down session we will review results against the success criteria, collect your feedback and agree the next step.

Best regards,
{{psc}}', 50);
