create index if not exists family_groups_owner_user_idx on public.family_groups(owner_user_id);
create index if not exists family_members_user_id_idx on public.family_members(user_id);

create policy "Memberships are managed only by the trusted server"
 on public.memberships for all to authenticated
 using (false) with check (false);

create policy "Webhook events are managed only by the trusted server"
 on public.payment_webhook_events for all to authenticated
 using (false) with check (false);
