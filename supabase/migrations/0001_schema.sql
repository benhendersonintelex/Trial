-- 0001: tables. Run migrations in order: 0001, 0002, 0003, 0004, 0005, 0006.
create extension if not exists pgcrypto;

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  role text not null default 'psc' check (role in ('admin', 'manager', 'psc', 'viewer')),
  team text,
  created_at timestamptz not null default now()
);

create table lookups (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('application', 'capability', 'outcome_reason')),
  value text not null,
  active boolean not null default true,
  sort_order int not null default 0,
  unique (type, value)
);

create table templates (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('checklist', 'email')),
  stage text check (stage is null or stage in ('qualify', 'agree_plan', 'setup', 'kickoff', 'checkin_1', 'checkin_2', 'closedown')),
  label text not null,
  subject text,
  body text,
  required boolean not null default false,
  assignee text not null default 'PSC' check (assignee in ('PSC', 'Customer')),
  sort_order int not null default 0,
  active boolean not null default true,
  constraint checklist_needs_stage check (type <> 'checklist' or stage is not null)
);

create table trials (
  id uuid primary key default gen_random_uuid(),
  sf_account_name text not null,
  sf_opportunity_name text not null,
  sf_opportunity_url text,
  sf_opportunity_id text check (sf_opportunity_id is null or length(sf_opportunity_id) in (15, 18)),
  acv_usd numeric(14, 2) check (acv_usd is null or acv_usd >= 0),
  customer_contact_name text,
  customer_contact_email text,
  customer_decision_maker text,
  ae_owner text,
  psc_owner uuid not null references profiles(id),
  applications text[] not null default '{}',
  capabilities text[] not null default '{}',
  trial_type text not null default 'Standard trial'
    check (trial_type in ('Standard trial', 'Proof of concept', 'Pilot', 'Proof of value', 'Early Adopter')),
  business_problem text,
  scope_in text,
  scope_out text,
  trial_length_days int not null default 14 check (trial_length_days between 1 and 90),
  qualify_decision text check (qualify_decision in ('go', 'not_ready', 'decline')),
  start_date date,
  end_date date,
  closedown_session_at timestamptz,
  last_customer_activity_at timestamptz,
  environment_details text,
  integrations_required text,
  security_legal_status text not null default 'Not started'
    check (security_legal_status in ('Not started', 'In progress', 'Complete', 'Not required')),
  security_legal_notes text,
  stage text not null default 'qualify'
    check (stage in ('qualify', 'agree_plan', 'setup', 'kickoff', 'checkin_1', 'checkin_2', 'closedown', 'outcome')),
  health_override text check (health_override in ('Green', 'Amber', 'Red')),
  outcome text not null default 'Open'
    check (outcome in ('Open', 'Success', 'Partial success', 'Failed', 'No decision', 'Withdrawn')),
  outcome_reason text,
  outcome_notes text,
  outcome_recorded_at timestamptz,
  lessons_learned text,
  reference_candidate boolean not null default false,
  next_step text,
  next_step_owner text,
  next_step_date date,
  expected_decision_date date,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table trial_checklist_items (
  id uuid primary key default gen_random_uuid(),
  trial_id uuid not null references trials(id) on delete cascade,
  stage text not null check (stage in ('qualify', 'agree_plan', 'setup', 'kickoff', 'checkin_1', 'checkin_2', 'closedown')),
  label text not null,
  required boolean not null default false,
  done boolean not null default false,
  done_at timestamptz,
  done_by uuid references profiles(id),
  assignee text not null default 'PSC' check (assignee in ('PSC', 'Customer')),
  due_date date,
  notes text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table trial_success_criteria (
  id uuid primary key default gen_random_uuid(),
  trial_id uuid not null references trials(id) on delete cascade,
  position int not null default 0,
  description text not null,
  owner text,
  target text,
  status text not null default 'not_started'
    check (status in ('not_started', 'on_track', 'at_risk', 'not_met', 'met')),
  created_at timestamptz not null default now()
);

create table trial_checkins (
  id uuid primary key default gen_random_uuid(),
  trial_id uuid not null references trials(id) on delete cascade,
  checkin_type text not null check (checkin_type in ('kickoff', 'checkin_1', 'checkin_2', 'closedown')),
  held_at timestamptz,
  attendees text,
  notes text,
  sentiment int check (sentiment between 1 and 5),
  questions_log jsonb not null default '[]'::jsonb,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

create table trial_feedback (
  id uuid primary key default gen_random_uuid(),
  trial_id uuid not null references trials(id) on delete cascade,
  source_stage text not null check (source_stage in ('kickoff', 'checkin_1', 'checkin_2', 'closedown')),
  sentiment int check (sentiment between 1 and 5),
  criteria_ratings jsonb not null default '{}'::jsonb,
  top_positives text[] not null default '{}',
  top_concerns text[] not null default '{}',
  feature_requests text,
  product_area text,
  competitor text,
  would_buy text check (would_buy in ('Yes', 'Maybe', 'No', 'Unknown')),
  would_buy_reason text,
  stakeholders_to_inform text,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

create table trial_attachments (
  id uuid primary key default gen_random_uuid(),
  trial_id uuid not null references trials(id) on delete cascade,
  storage_path text not null,
  file_name text not null,
  content_type text,
  size_bytes bigint,
  uploaded_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

-- No foreign key on trial_id so the audit trail survives deletes.
create table trial_activity_log (
  id bigserial primary key,
  trial_id uuid not null,
  user_id uuid,
  action text not null,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);

create index trials_stage_idx on trials (stage);
create index trials_outcome_idx on trials (outcome);
create index trials_psc_idx on trials (psc_owner);
create index trials_start_idx on trials (start_date);
create index checklist_trial_stage_idx on trial_checklist_items (trial_id, stage);
create index criteria_trial_idx on trial_success_criteria (trial_id);
create index checkins_trial_idx on trial_checkins (trial_id);
create index feedback_trial_idx on trial_feedback (trial_id);
create index attachments_trial_idx on trial_attachments (trial_id);
create index activity_trial_idx on trial_activity_log (trial_id, created_at desc);
