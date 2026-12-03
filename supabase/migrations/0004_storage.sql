-- 0004: private bucket for trial files. Path convention: {trial_id}/{uuid}-{filename}
insert into storage.buckets (id, name, public)
values ('trial-files', 'trial-files', false)
on conflict (id) do nothing;

create policy "trial files: read" on storage.objects for select to authenticated
  using (bucket_id = 'trial-files');

create policy "trial files: upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'trial-files' and public.can_edit_trial(((storage.foldername(name))[1])::uuid));

create policy "trial files: delete" on storage.objects for delete to authenticated
  using (bucket_id = 'trial-files' and public.can_edit_trial(((storage.foldername(name))[1])::uuid));
