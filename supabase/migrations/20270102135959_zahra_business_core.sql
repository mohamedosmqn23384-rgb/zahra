-- Zahra Business: tenant-isolated business profiles, offerings, enquiries and booking requests.
-- Applied to the existing zahra-production Supabase project on 2027-01-02.
create table if not exists public.businesses (
 id uuid primary key default gen_random_uuid(),
 owner_user_id uuid not null references auth.users(id) on delete cascade,
 name text not null check (char_length(trim(name)) between 2 and 120),
 slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 80),
 category text not null check (category in ('shop','restaurant','salon','other')),
 description text not null default '' check (char_length(description) <= 1200),
 public_email text not null default '' check (char_length(public_email) <= 254),
 public_phone text not null default '' check (char_length(public_phone) <= 40),
 address text not null default '' check (char_length(address) <= 300),
 timezone text not null default 'Europe/London',
 public_enabled boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists businesses_owner_user_idx on public.businesses(owner_user_id);
alter table public.businesses enable row level security;
revoke all on public.businesses from anon, authenticated;
grant select, insert, update, delete on public.businesses to authenticated;
grant select on public.businesses to anon;
create policy "Owners manage their businesses" on public.businesses for all to authenticated using ((select auth.uid()) = owner_user_id) with check ((select auth.uid()) = owner_user_id);
create policy "Visitors can view published businesses" on public.businesses for select to anon, authenticated using (public_enabled = true);

create table if not exists public.business_services (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.businesses(id) on delete cascade,
 name text not null check (char_length(trim(name)) between 2 and 120),
 description text not null default '' check (char_length(description) <= 600),
 duration_minutes integer check (duration_minutes between 5 and 600),
 price_gbp numeric(10,2) check (price_gbp is null or price_gbp >= 0),
 active boolean not null default true,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists business_services_business_idx on public.business_services(business_id);
alter table public.business_services enable row level security;
revoke all on public.business_services from anon, authenticated;
grant select, insert, update, delete on public.business_services to authenticated;
grant select on public.business_services to anon;
create policy "Owners manage their business services" on public.business_services for all to authenticated using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_user_id = (select auth.uid()))) with check (exists (select 1 from public.businesses b where b.id = business_id and b.owner_user_id = (select auth.uid())));
create policy "Visitors can view active services of published businesses" on public.business_services for select to anon, authenticated using (active = true and exists (select 1 from public.businesses b where b.id = business_id and b.public_enabled = true));

create table if not exists public.business_booking_requests (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.businesses(id) on delete cascade,
 service_id uuid references public.business_services(id) on delete set null,
 customer_name text not null check (char_length(trim(customer_name)) between 2 and 120),
 customer_email text not null check (char_length(trim(customer_email)) between 5 and 254),
 customer_phone text not null default '' check (char_length(customer_phone) <= 40),
 requested_at timestamptz not null,
 customer_note text not null default '' check (char_length(customer_note) <= 1000),
 status text not null default 'pending' check (status in ('pending','confirmed','declined','cancelled')),
 created_at timestamptz not null default now()
);
create index if not exists business_booking_requests_business_date_idx on public.business_booking_requests(business_id, requested_at);
alter table public.business_booking_requests enable row level security;
revoke all on public.business_booking_requests from anon, authenticated;
grant select, update on public.business_booking_requests to authenticated;
grant insert on public.business_booking_requests to anon, authenticated;
create policy "Owners view booking requests" on public.business_booking_requests for select to authenticated using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_user_id = (select auth.uid())));
create policy "Owners update booking requests" on public.business_booking_requests for update to authenticated using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_user_id = (select auth.uid()))) with check (exists (select 1 from public.businesses b where b.id = business_id and b.owner_user_id = (select auth.uid())));
create policy "Visitors can request bookings for published businesses" on public.business_booking_requests for insert to anon, authenticated with check (status = 'pending' and exists (select 1 from public.businesses b where b.id = business_id and b.public_enabled = true) and (service_id is null or exists (select 1 from public.business_services s where s.id = service_id and s.business_id = business_id and s.active = true)));

create table if not exists public.business_enquiries (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.businesses(id) on delete cascade,
 customer_name text not null check (char_length(trim(customer_name)) between 2 and 120),
 customer_email text not null check (char_length(trim(customer_email)) between 5 and 254),
 subject text not null default '' check (char_length(subject) <= 160),
 message text not null check (char_length(trim(message)) between 5 and 2000),
 status text not null default 'new' check (status in ('new','read','replied','closed')),
 created_at timestamptz not null default now()
);
create index if not exists business_enquiries_business_created_idx on public.business_enquiries(business_id, created_at desc);
alter table public.business_enquiries enable row level security;
revoke all on public.business_enquiries from anon, authenticated;
grant select, update on public.business_enquiries to authenticated;
grant insert on public.business_enquiries to anon, authenticated;
create policy "Owners view enquiries" on public.business_enquiries for select to authenticated using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_user_id = (select auth.uid())));
create policy "Owners update enquiries" on public.business_enquiries for update to authenticated using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_user_id = (select auth.uid()))) with check (exists (select 1 from public.businesses b where b.id = business_id and b.owner_user_id = (select auth.uid())));
create policy "Visitors can submit enquiries to published businesses" on public.business_enquiries for insert to anon, authenticated with check (status = 'new' and exists (select 1 from public.businesses b where b.id = business_id and b.public_enabled = true));
