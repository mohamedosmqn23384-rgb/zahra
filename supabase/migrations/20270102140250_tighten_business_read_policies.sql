-- Consolidate public and owner read policies to avoid duplicate permissive SELECT policies.
drop policy if exists "Owners manage their businesses" on public.businesses;
drop policy if exists "Visitors can view published businesses" on public.businesses;
create policy "Owners and visitors read businesses" on public.businesses
 for select to anon, authenticated
 using (public_enabled = true or (select auth.uid()) = owner_user_id);
create policy "Owners insert their businesses" on public.businesses
 for insert to authenticated with check ((select auth.uid()) = owner_user_id);
create policy "Owners update their businesses" on public.businesses
 for update to authenticated using ((select auth.uid()) = owner_user_id)
 with check ((select auth.uid()) = owner_user_id);
create policy "Owners delete their businesses" on public.businesses
 for delete to authenticated using ((select auth.uid()) = owner_user_id);

drop policy if exists "Owners manage their business services" on public.business_services;
drop policy if exists "Visitors can view active services of published businesses" on public.business_services;
create policy "Owners and visitors read business services" on public.business_services
 for select to anon, authenticated
 using (
   (active = true and exists (select 1 from public.businesses b where b.id = business_id and b.public_enabled = true))
   or exists (select 1 from public.businesses b where b.id = business_id and b.owner_user_id = (select auth.uid()))
 );
create policy "Owners insert their business services" on public.business_services
 for insert to authenticated with check (
   exists (select 1 from public.businesses b where b.id = business_id and b.owner_user_id = (select auth.uid()))
 );
create policy "Owners update their business services" on public.business_services
 for update to authenticated using (
   exists (select 1 from public.businesses b where b.id = business_id and b.owner_user_id = (select auth.uid()))
 ) with check (
   exists (select 1 from public.businesses b where b.id = business_id and b.owner_user_id = (select auth.uid()))
 );
create policy "Owners delete their business services" on public.business_services
 for delete to authenticated using (
   exists (select 1 from public.businesses b where b.id = business_id and b.owner_user_id = (select auth.uid()))
 );
create index if not exists business_booking_requests_service_idx on public.business_booking_requests(service_id);
