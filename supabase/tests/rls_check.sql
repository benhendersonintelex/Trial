-- MANUAL RLS CHECK. Run in the Supabase SQL editor after you have two PSC accounts.
-- 1. Sign in to the app as PSC A and as PSC B once each (creates two profiles).
-- 2. Find their ids:  select id, email, role from profiles;
-- 3. Replace the placeholders below and run the blocks one at a time.
-- Each block should give the result shown in the comment.

-- Pretend to be PSC A (replace the uuid).
select set_config('request.jwt.claims', '{"sub":"<PSC_A_UUID>","role":"authenticated"}', true);
set local role authenticated;

-- a) PSC A can read all trials (read-only view of the whole book). Expect: a count, no error.
select count(*) as visible_trials from trials;

-- b) PSC A cannot change PSC B's trial. Expect: UPDATE 0.
update trials set business_problem = 'hacked' where psc_owner = '<PSC_B_UUID>';

-- c) PSC A cannot promote themselves. Expect: ERROR "Only an admin can change a role".
update profiles set role = 'admin' where id = '<PSC_A_UUID>';

-- d) PSC A cannot read the activity log. Expect: 0 rows.
select count(*) from trial_activity_log;

reset role;
