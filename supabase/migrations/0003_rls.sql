-- 0003: row level security. Every table is locked down by default.
alter table profiles enable row level security;
alter table lookups enable row level security;
alter table templates enable row level security;
alter table trials enable row level security;
alter table trial_checklist_items enable row level security;
alter table trial_success_criteria enable row level security;
alter table trial_checkins enable row level security;
alter table trial_feedback enable row level security;
alter table trial_attachments enable row level security;
alter table trial_activity_log enable row level security;

-- Profiles: everyone signed in can see names. Users can edit their own profile. Admins can edit any.
create policy "profiles: signed-in users read" on profiles for select to authenticated using (true);
create policy "profiles: users edit own" on profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles: admins edit any" on profiles for update to authenticated
  using (public.current_role_name() = 'admin') with check (true);

-- Reference data: everyone reads. Admins manage lookups. Managers manage templates.
create policy "lookups: read" on lookups for select to authenticated using (true);
create policy "lookups: admins write" on lookups for all to authenticated
  using (public.current_role_name() = 'admin') with check (public.current_role_name() = 'admin');

create policy "templates: read" on templates for select to authenticated using (true);
create policy "templates: managers write" on templates for all to authenticated
  using (public.is_manager()) with check (public.is_manager());

-- Trials: everyone signed in reads all trials (PSCs see the whole book, read only, unless they own it).
create policy "trials: signed-in users read" on trials for select to authenticated using (true);

create policy "trials: PSCs create own, managers create any" on trials for insert to authenticated
  with check (
    public.current_role_name() in ('admin', 'manager', 'psc')
    and (psc_owner = auth.uid() or public.is_manager())
  );

create policy "trials: owners and managers update" on trials for update to authenticated
  using (public.can_edit_trial(id))
  with check (public.is_manager() or psc_owner = auth.uid());

create policy "trials: managers delete" on trials for delete to authenticated
  using (public.is_manager());

-- Child tables: everyone reads. Only the owning PSC, or a manager, writes.
create policy "checklist: read" on trial_checklist_items for select to authenticated using (true);
create policy "checklist: owners write" on trial_checklist_items for all to authenticated
  using (public.can_edit_trial(trial_id)) with check (public.can_edit_trial(trial_id));

create policy "criteria: read" on trial_success_criteria for select to authenticated using (true);
create policy "criteria: owners write" on trial_success_criteria for all to authenticated
  using (public.can_edit_trial(trial_id)) with check (public.can_edit_trial(trial_id));

create policy "checkins: read" on trial_checkins for select to authenticated using (true);
create policy "checkins: owners write" on trial_checkins for all to authenticated
  using (public.can_edit_trial(trial_id)) with check (public.can_edit_trial(trial_id));

create policy "feedback: read" on trial_feedback for select to authenticated using (true);
create policy "feedback: owners write" on trial_feedback for all to authenticated
  using (public.can_edit_trial(trial_id)) with check (public.can_edit_trial(trial_id));

create policy "attachments: read" on trial_attachments for select to authenticated using (true);
create policy "attachments: owners write" on trial_attachments for all to authenticated
  using (public.can_edit_trial(trial_id)) with check (public.can_edit_trial(trial_id));

-- Audit log: managers only. Written by triggers, never directly by users.
create policy "activity: managers read" on trial_activity_log for select to authenticated
  using (public.is_manager());
