-- 0006: a simple per-trial view for ad-hoc reporting (SQL editor, BI tools, CSV in Supabase).
-- security_invoker means the view respects the caller's RLS.
create or replace view trial_summary with (security_invoker = true) as
select
  id,
  sf_account_name,
  sf_opportunity_name,
  sf_opportunity_url,
  acv_usd,
  psc_owner,
  applications,
  capabilities,
  trial_type,
  trial_length_days,
  stage,
  outcome,
  outcome_reason,
  start_date,
  end_date,
  outcome_recorded_at,
  (outcome in ('Success', 'Partial success', 'Failed', 'No decision')) as is_completed,
  (outcome in ('Success', 'Partial success')) as is_won,
  case when start_date is not null and outcome_recorded_at is not null
       then (outcome_recorded_at::date - start_date) end as actual_days
from trials;
