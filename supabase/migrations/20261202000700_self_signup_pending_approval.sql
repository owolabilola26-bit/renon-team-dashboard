-- =====================================================================
-- RENON DASHBOARD  |  Migration 7: self sign-up, pending approval
-- Run this SEVENTH, after migrations 1 to 6.
--
-- Team members can now create their own account from the website.
-- To keep strangers out, EVERY new account starts INACTIVE ("pending").
-- A pending account can sign in but sees nothing: no team, no tasks, no goals.
-- The administrator switches the account on (is_active = true) to approve it.
--
-- Existing accounts are NOT changed. Safe to run twice.
-- =====================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, is_active)
  values (
    new.id,
    new.email,
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)), 100),
    false            -- pending until an administrator approves
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;
-- (The on_auth_user_created trigger from migration 2 keeps calling this same function.)
