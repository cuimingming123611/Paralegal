drop policy if exists lawyer_avatars_upload on storage.objects;
create policy lawyer_avatars_upload on storage.objects
for insert to authenticated
with check (bucket_id = 'lawyer-avatars');

drop policy if exists lawyer_avatars_read on storage.objects;
create policy lawyer_avatars_read on storage.objects
for select to anon, authenticated
using (bucket_id = 'lawyer-avatars');