insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('survey-photos', 'survey-photos', false, 10485760, array['image/jpeg']);

create policy "Insert own survey photos" on storage.objects
for insert to authenticated with check (
  bucket_id = 'survey-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Read own survey photos" on storage.objects
for select to authenticated using (
  bucket_id = 'survey-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
);
