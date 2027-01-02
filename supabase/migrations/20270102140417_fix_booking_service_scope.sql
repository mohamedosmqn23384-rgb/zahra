-- Ensure a requested service belongs to the same published business as the booking request.
drop policy if exists "Visitors can request bookings for published businesses" on public.business_booking_requests;
create policy "Visitors can request bookings for published businesses" on public.business_booking_requests
 for insert to anon, authenticated with check (
   status = 'pending'
   and exists (
     select 1 from public.businesses b
     where b.id = business_booking_requests.business_id and b.public_enabled = true
   )
   and (
     service_id is null
     or exists (
       select 1 from public.business_services s
       where s.id = business_booking_requests.service_id
         and s.business_id = business_booking_requests.business_id
         and s.active = true
     )
   )
 );
