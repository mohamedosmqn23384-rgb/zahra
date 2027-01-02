-- The current Zahra Business workspace supports one business profile per account.
create unique index if not exists businesses_owner_user_unique_idx
  on public.businesses(owner_user_id);
