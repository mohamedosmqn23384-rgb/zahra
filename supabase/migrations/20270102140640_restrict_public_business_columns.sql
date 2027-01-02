-- Public visitors need business display fields, not the account owner identifier or internal metadata.
revoke select on public.businesses from anon;
grant select (id, name, slug, category, description, public_email, public_phone, address)
  on public.businesses to anon;
