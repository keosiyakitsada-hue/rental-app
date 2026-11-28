-- CUTOVER ONLY: apply together with the React frontend release.
-- The original HTML frontend writes readings/invoices directly and cannot bill
-- after this step. Do not apply while it is still the only available frontend.
begin;
revoke insert,update,delete on public.invoices,public.meter_readings from authenticated,anon;
commit;
