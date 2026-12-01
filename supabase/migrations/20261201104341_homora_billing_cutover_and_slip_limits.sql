-- React billing is deployed: writes must use its transactional RPCs.
-- Existing invoices, readings and stored files are preserved.
revoke insert,update,delete on public.invoices,public.meter_readings from authenticated,anon;
-- Enforce the same slip limits at the Storage service as in the browser.
update storage.buckets
set public=false,file_size_limit=5242880,
    allowed_mime_types=array['image/jpeg','image/png','image/webp']
where id='slips';
