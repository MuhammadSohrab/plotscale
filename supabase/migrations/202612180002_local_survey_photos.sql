-- Older clients must no longer be able to submit survey photos.
-- Keep owner read access for any previously submitted records.
drop policy if exists "Insert own survey photos" on storage.objects;
