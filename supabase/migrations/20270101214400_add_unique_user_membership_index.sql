-- A user can have one current Zahra membership record.
-- This index is also applied to the production Supabase database.
create unique index if not exists memberships_user_id_unique_idx
  on public.memberships(user_id);
