-- READ ONLY. Run against the intended existing schema before migration approval.
select 'room_property_org_mismatches' as check_name,count(*) as affected from public.rooms r join public.properties p on p.id=r.property_id where r.org_id<>p.org_id
union all select 'tenant_room_org_mismatches',count(*) from public.tenants t join public.rooms r on r.id=t.room_id where t.org_id<>r.org_id
union all select 'invoice_tenant_room_mismatches',count(*) from public.invoices i join public.tenants t on t.id=i.tenant_id where i.org_id<>t.org_id or i.room_id<>t.room_id
union all select 'meter_room_org_mismatches',count(*) from public.meter_readings m join public.rooms r on r.id=m.room_id where m.org_id<>r.org_id
union all select 'invoice_room_org_mismatches',count(*) from public.invoices i join public.rooms r on r.id=i.room_id where i.org_id<>r.org_id
union all select 'orphan_meter_readings',count(*) from public.meter_readings m where not exists(select 1 from public.invoices i where i.room_id=m.room_id and i.month=m.month)
union all select 'negative_rates',count(*) from public.properties where water_rate<0 or elec_rate<0
union all select 'negative_rents',count(*) from public.rooms where rent_lak<0
union all select 'inconsistent_room_status',count(*) from public.rooms r where (r.status='occupied')<>exists(select 1 from public.tenants t where t.room_id=r.id and t.active)
union all select 'invalid_invoice_totals',count(*) from public.invoices where total_lak<>rent_lak+water_lak+elec_lak or rent_lak<0 or water_lak<0 or elec_lak<0
union all select 'invalid_meter_values_or_month',count(*) from public.meter_readings where water_prev<0 or elec_prev<0 or water_curr<water_prev or elec_curr<elec_prev or month<>date_trunc('month',month)::date
union all select 'invalid_invoice_month',count(*) from public.invoices where month<>date_trunc('month',month)::date;
