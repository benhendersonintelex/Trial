-- OPTIONAL demo data: 20 trials with fake names across every stage and outcome.
-- Run AFTER migrations, and AFTER you have signed in once (so a profile exists).
-- Delete them later with: delete from trials where sf_opportunity_name like 'DEMO %';
do $$
declare
  pid uuid;
begin
  select id into pid from profiles order by created_at limit 1;
  if pid is null then
    raise exception 'No profile found. Sign in to the app once, then run this again.';
  end if;

  insert into trials (sf_account_name, sf_opportunity_name, sf_opportunity_url, acv_usd, psc_owner,
    applications, capabilities, trial_type, business_problem, trial_length_days, qualify_decision,
    stage, outcome, outcome_reason, start_date, last_customer_activity_at, outcome_recorded_at)
  values
    ('Northwind Energy', 'DEMO Northwind Incident Trial', 'https://example.lightning.force.com/lightning/r/Opportunity/DEMO01/view', 90000, pid,
      array['Incident Management'], array['Integration','Reporting'], 'Standard trial', 'Incidents tracked in spreadsheets', 14, null,
      'qualify', 'Open', null, null, null, null),
    ('Bluepeak Logistics', 'DEMO Bluepeak Audit PoC', 'https://example.lightning.force.com/lightning/r/Opportunity/DEMO02/view', 45000, pid,
      array['Audit management'], array['Automation'], 'Proof of concept', 'Audit findings scattered across sites', 14, 'go',
      'agree_plan', 'Open', null, null, null, null),
    ('Harbor Foods', 'DEMO Harbor Permits Pilot', 'https://example.lightning.force.com/lightning/r/Opportunity/DEMO03/view', 60000, pid,
      array['Permits Management'], array['Security'], 'Pilot', 'Permit approvals take too long', 14, 'go',
      'setup', 'Open', null, null, null, null),
    ('Orion Chemicals', 'DEMO Orion Observations Trial', 'https://example.lightning.force.com/lightning/r/Opportunity/DEMO04/view', 75000, pid,
      array['Observations'], array['AI features','Mobile'], 'Standard trial', 'Field observations not captured', 14, 'go',
      'kickoff', 'Open', null, current_date, now(), null),
    ('Meridian Rail', 'DEMO Meridian Training Trial', 'https://example.lightning.force.com/lightning/r/Opportunity/DEMO05/view', 110000, pid,
      array['Training Management'], array['Reporting'], 'Proof of value', 'Training records not auditable', 14, 'go',
      'checkin_1', 'Open', null, current_date - 4, now() - interval '1 day', null),
    ('Summit Mining', 'DEMO Summit Inspections', 'https://example.lightning.force.com/lightning/r/Opportunity/DEMO06/view', 80000, pid,
      array['Inspections'], array['Data migration'], 'Standard trial', 'Inspection data in paper forms', 14, 'go',
      'checkin_1', 'Open', null, current_date - 4, now() - interval '6 days', null),
    ('Pioneer Pharma', 'DEMO Pioneer Vaccine Trial', 'https://example.lightning.force.com/lightning/r/Opportunity/DEMO07/view', 150000, pid,
      array['Vaccine Management'], array['Integration'], 'Standard trial', 'Cold chain records incomplete', 14, 'go',
      'checkin_2', 'Open', null, current_date - 8, now() - interval '2 days', null),
    ('Helix Biotech', 'DEMO Helix Action Plans', 'https://example.lightning.force.com/lightning/r/Opportunity/DEMO08/view', 52000, pid,
      array['Action Plans'], array['APIs'], 'Proof of concept', 'Actions lost between meetings', 14, 'go',
      'checkin_2', 'Open', null, current_date - 9, now() - interval '1 day', null),
    ('Atlas Construction', 'DEMO Atlas JSA Trial', 'https://example.lightning.force.com/lightning/r/Opportunity/DEMO09/view', 40000, pid,
      array['Job Safety Analysis'], array['Mobile'], 'Standard trial', 'Paper JSAs on site', 14, 'go',
      'closedown', 'Open', null, current_date - 13, now() - interval '1 day', null),
    ('Vertex Automotive', 'DEMO Vertex APQP Trial', 'https://example.lightning.force.com/lightning/r/Opportunity/DEMO10/view', 95000, pid,
      array['APQP & PPAP Manager'], array['Automation','Reporting'], 'Pilot', 'PPAP packs assembled by hand', 14, 'go',
      'closedown', 'Open', null, current_date - 14, now() - interval '2 days', null),
    ('Crestline Water', 'DEMO Crestline Water Quality', 'https://example.lightning.force.com/lightning/r/Opportunity/DEMO11/view', 65000, pid,
      array['Water Quality Management'], array['Reporting'], 'Standard trial', 'Sampling results in separate systems', 14, 'go',
      'outcome', 'Success', null, current_date - 30, null, now() - interval '16 days'),
    ('Redwood Paper', 'DEMO Redwood Waste Trial', 'https://example.lightning.force.com/lightning/r/Opportunity/DEMO12/view', 58000, pid,
      array['Waste Management'], array['Input AI'], 'Standard trial', 'Waste logs inconsistent', 14, 'go',
      'outcome', 'Success', null, current_date - 28, null, now() - interval '14 days'),
    ('Silverline Aero', 'DEMO Silverline Aviation Safety', 'https://example.lightning.force.com/lightning/r/Opportunity/DEMO13/view', 120000, pid,
      array['Safety Assurance (Aviation)'], array['insight AI'], 'Proof of concept', 'Safety assurance evidence is manual', 14, 'go',
      'outcome', 'Partial success', 'Feature gap', current_date - 35, null, now() - interval '20 days'),
    ('Granite Utilities', 'DEMO Granite Compliance', 'https://example.lightning.force.com/lightning/r/Opportunity/DEMO14/view', 70000, pid,
      array['Compliance Tracking'], array['Reporting'], 'Standard trial', 'Compliance evidence gathered late', 14, 'go',
      'outcome', 'Failed', 'Price', current_date - 40, null, now() - interval '26 days'),
    ('Coastline Ports', 'DEMO Coastline Shipping', 'https://example.lightning.force.com/lightning/r/Opportunity/DEMO15/view', 88000, pid,
      array['Shipping, Receiving & Inspection'], array['Integration'], 'Standard trial', 'Receiving checks on paper', 14, 'go',
      'outcome', 'No decision', 'Timing', current_date - 45, null, now() - interval '30 days'),
    ('Baltic Steel', 'DEMO Baltic Management of Change', 'https://example.lightning.force.com/lightning/r/Opportunity/DEMO16/view', 99000, pid,
      array['Management of Change'], array['Automation'], 'Pilot', 'MoC approvals slow', 14, 'go',
      'outcome', 'Failed', 'Champion left', current_date - 50, null, now() - interval '36 days'),
    ('Pinnacle Health', 'DEMO Pinnacle Health Screening', 'https://example.lightning.force.com/lightning/r/Opportunity/DEMO17/view', 110000, pid,
      array['Health Screening'], array['Security'], 'Early Adopter', 'Screening records fragmented', 14, 'go',
      'outcome', 'Success', null, current_date - 60, null, now() - interval '45 days'),
    ('Ironbridge Civil', 'DEMO Ironbridge Incident', 'https://example.lightning.force.com/lightning/r/Opportunity/DEMO18/view', 47000, pid,
      array['EHS Incident Management'], array['Integration'], 'Standard trial', 'Incident reporting delays', 14, 'go',
      'outcome', 'Withdrawn', 'Competitor chosen', current_date - 55, null, now() - interval '50 days'),
    ('Quarry Field', 'DEMO Quarry Toolbox Talks', 'https://example.lightning.force.com/lightning/r/Opportunity/DEMO19/view', 22000, pid,
      array['Toolbox Talks'], array['Mobile'], 'Standard trial', 'Toolbox talk attendance not tracked', 14, 'go',
      'checkin_1', 'Open', null, current_date - 2, now() - interval '3 days', null),
    ('Lakeside Retail', 'DEMO Lakeside Case Management', 'https://example.lightning.force.com/lightning/r/Opportunity/DEMO20/view', 36000, pid,
      array['Case Management'], array['Reporting'], 'Proof of value', 'Customer cases handled in email', 14, 'go',
      'closedown', 'Open', null, current_date - 20, now() - interval '3 days', null);

  update trials
  set end_date = start_date + trial_length_days
  where sf_opportunity_name like 'DEMO %' and start_date is not null;
end $$;
