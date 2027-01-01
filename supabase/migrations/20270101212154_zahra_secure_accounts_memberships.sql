-- Zahra production Supabase migration
-- Supabase Auth owns credentials and sessions. Never store password hashes here.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_display_name_length check (char_length(display_name) <= 80)
);
alter table public.profiles enable row level security;
revoke all on public.profiles from anon;
grant select, insert, update on public.profiles to authenticated;
create policy "Users can read their own profile" on public.profiles
 for select to authenticated using ((select auth.uid()) = id);
create policy "Users can create their own profile" on public.profiles
 for insert to authenticated with check ((select auth.uid()) = id);
create policy "Users can update their own profile" on public.profiles
 for update to authenticated using ((select auth.uid()) = id)
 with check ((select auth.uid()) = id);

create or replace function public.handle_new_zahra_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
 insert into public.profiles (id, display_name)
 values (new.id, coalesce(new.raw_user_meta_data->>'display_name',''))
 on conflict (id) do nothing;
 return new;
end;
$$;
revoke all on function public.handle_new_zahra_user() from public, anon, authenticated;
drop trigger if exists on_zahra_auth_user_created on auth.users;
create trigger on_zahra_auth_user_created after insert on auth.users
 for each row execute procedure public.handle_new_zahra_user();

create table if not exists public.family_groups (
 id uuid primary key default gen_random_uuid(),
 owner_user_id uuid not null references auth.users(id) on delete restrict,
 name text not null default 'My family',
 created_at timestamptz not null default now(),
 constraint family_name_length check (char_length(name) between 1 and 80)
);
alter table public.family_groups enable row level security;
revoke all on public.family_groups from anon;
grant select, insert, update, delete on public.family_groups to authenticated;
create policy "Family owners manage their groups" on public.family_groups
 for all to authenticated using ((select auth.uid()) = owner_user_id)
 with check ((select auth.uid()) = owner_user_id);

create table if not exists public.family_members (
 id uuid primary key default gen_random_uuid(),
 family_id uuid not null references public.family_groups(id) on delete cascade,
 user_id uuid references auth.users(id) on delete cascade,
 invited_email text,
 role text not null default 'member' check (role in ('owner','adult','member','child')),
 status text not null default 'invited' check (status in ('invited','active','removed')),
 created_at timestamptz not null default now(),
 constraint family_member_identity check (user_id is not null or invited_email is not null)
);
create unique index if not exists family_members_user_unique on public.family_members(family_id,user_id) where user_id is not null;
alter table public.family_members enable row level security;
revoke all on public.family_members from anon;
grant select, insert, update, delete on public.family_members to authenticated;
create policy "Family owners manage members" on public.family_members
 for all to authenticated
 using (exists (select 1 from public.family_groups g where g.id=family_id and g.owner_user_id=(select auth.uid())))
 with check (exists (select 1 from public.family_groups g where g.id=family_id and g.owner_user_id=(select auth.uid())));

create table if not exists public.memberships (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete restrict,
 plan_id text not null check (plan_id in ('free','extra','family','business')),
 status text not null default 'inactive' check (status in ('inactive','trialing','active','past_due','cancelled','incomplete')),
 provider text not null default 'stripe' check (provider in ('stripe','manual')),
 provider_customer_id text,
 provider_subscription_id text unique,
 current_period_start timestamptz,
 current_period_end timestamptz,
 cancel_at_period_end boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists memberships_user_idx on public.memberships(user_id);
alter table public.memberships enable row level security;
revoke all on public.memberships from anon, authenticated;

create table if not exists public.payment_webhook_events (
 provider_event_id text primary key,
 event_type text not null,
 processed_at timestamptz not null default now()
);
alter table public.payment_webhook_events enable row level security;
revoke all on public.payment_webhook_events from anon, authenticated;
