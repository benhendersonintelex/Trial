-- 0002: helper functions, stage gate, audit log, checklist seeding, profile guard.

-- Role helpers. SECURITY DEFINER so policies can use them without recursion.
create or replace function public.current_role_name()
returns text language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid()
$$;

create or replace function public.is_manager()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.current_role_name() in ('admin', 'manager'), false)
$$;

-- A PSC can edit only trials they own. Managers and admins can edit any trial. Viewers cannot edit.
create or replace function public.can_edit_trial(t_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from trials t
    where t.id = t_id
      and (public.is_manager() or (t.psc_owner = auth.uid() and public.current_role_name() = 'psc'))
  )
$$;

-- New auth users get a profile automatically, as PSC by default.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Only an admin can change a role. This stops users promoting themselves.
-- With no signed-in user (SQL editor, migrations) the change is allowed.
create or replace function public.guard_profile_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role
     and auth.uid() is not null
     and public.current_role_name() is distinct from 'admin' then
    raise exception 'Only an admin can change a role';
  end if;
  return new;
end $$;

drop trigger if exists profiles_guard_role on profiles;
create trigger profiles_guard_role
  before update on profiles
  for each row execute function public.guard_profile_role();

-- Keeps updated_at current and stamps outcome_recorded_at when the outcome changes.
create or replace function public.touch_trial()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  if new.outcome is distinct from old.outcome then
    new.outcome_recorded_at := case when new.outcome = 'Open' then null else now() end;
  end if;
  return new;
end $$;

drop trigger if exists trials_touch on trials;
create trigger trials_touch
  before update on trials
  for each row execute function public.touch_trial();

create or replace function public.stage_index(s text)
returns int language sql immutable as $$
  select case s
    when 'qualify' then 0 when 'agree_plan' then 1 when 'setup' then 2 when 'kickoff' then 3
    when 'checkin_1' then 4 when 'checkin_2' then 5 when 'closedown' then 6 when 'outcome' then 7
  end
$$;

-- Stage gate: a trial cannot move forward while its required items for the current stage are open.
-- Moving backwards (reopen) is always allowed.
create or replace function public.enforce_stage_gate()
returns trigger language plpgsql as $$
declare
  missing int;
begin
  if new.stage is distinct from old.stage and public.stage_index(new.stage) > public.stage_index(old.stage) then
    select count(*) into missing
    from trial_checklist_items
    where trial_id = old.id and stage = old.stage and required and not done;

    if missing > 0 then
      raise exception 'Cannot advance from %: % required checklist item(s) not done', old.stage, missing;
    end if;

    if old.stage = 'qualify' and new.qualify_decision is distinct from 'go' then
      raise exception 'Record the qualify decision as Go before advancing';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trials_stage_gate on trials;
create trigger trials_stage_gate
  before update on trials
  for each row execute function public.enforce_stage_gate();

-- Audit: trial inserts and updates.
create or replace function public.log_trial_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into trial_activity_log (trial_id, user_id, action, before, after)
    values (new.id, auth.uid(), 'trial.created', null, to_jsonb(new));
  elsif tg_op = 'UPDATE' then
    insert into trial_activity_log (trial_id, user_id, action, before, after)
    values (
      new.id,
      auth.uid(),
      case
        when new.stage is distinct from old.stage then 'trial.stage_changed'
        when new.outcome is distinct from old.outcome then 'trial.outcome_changed'
        else 'trial.updated'
      end,
      to_jsonb(old),
      to_jsonb(new)
    );
  end if;
  return null;
end $$;

drop trigger if exists trials_audit on trials;
create trigger trials_audit
  after insert or update on trials
  for each row execute function public.log_trial_change();

-- Audit: child tables (checklist, criteria, check-ins, feedback, files).
create or replace function public.log_child_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  tid uuid;
begin
  if tg_op = 'DELETE' then tid := old.trial_id; else tid := new.trial_id; end if;
  insert into trial_activity_log (trial_id, user_id, action, before, after)
  values (
    tid,
    auth.uid(),
    tg_table_name || '.' || lower(tg_op),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return null;
end $$;

drop trigger if exists checklist_audit on trial_checklist_items;
create trigger checklist_audit after insert or update or delete on trial_checklist_items
  for each row execute function public.log_child_change();

drop trigger if exists criteria_audit on trial_success_criteria;
create trigger criteria_audit after insert or update or delete on trial_success_criteria
  for each row execute function public.log_child_change();

drop trigger if exists checkins_audit on trial_checkins;
create trigger checkins_audit after insert or update or delete on trial_checkins
  for each row execute function public.log_child_change();

drop trigger if exists feedback_audit on trial_feedback;
create trigger feedback_audit after insert or update or delete on trial_feedback
  for each row execute function public.log_child_change();

drop trigger if exists attachments_audit on trial_attachments;
create trigger attachments_audit after insert or update or delete on trial_attachments
  for each row execute function public.log_child_change();

-- Every new trial gets the runbook checklist from the templates table.
create or replace function public.seed_trial_checklist()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into trial_checklist_items (trial_id, stage, label, required, assignee, sort_order)
  select new.id, t.stage, t.label, t.required, t.assignee, t.sort_order
  from templates t
  where t.type = 'checklist' and t.active
  order by t.sort_order;
  return null;
end $$;

drop trigger if exists trials_seed_checklist on trials;
create trigger trials_seed_checklist
  after insert on trials
  for each row execute function public.seed_trial_checklist();
