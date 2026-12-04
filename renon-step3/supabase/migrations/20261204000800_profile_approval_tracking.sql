-- =====================================================================
-- RENON DASHBOARD  |  Migration 8: remember who has been approved
-- Run this EIGHTH, after migrations 1 to 7. Additive and safe to run twice.
--
-- Problem: "pending" and "deactivated" both meant is_active = false, so a
-- member you deactivated showed up under "Waiting for approval".
--
-- Fix: profiles get approved_at.
--   approved_at empty + is_active false  = PENDING   (never approved)
--   approved_at set   + is_active false  = DEACTIVATED (was approved before)
-- It is filled automatically the first time an account becomes active, so the
-- website only has to switch is_active on. Members cannot change approved_at.
-- =====================================================================

alter table public.profiles
  add column if not exists approved_at timestamptz;

-- Everyone who is already active has, by definition, been approved.
update public.profiles
   set approved_at = created_at
 where is_active
   and approved_at is null;

-- Same protection as migration 6, with ONE addition: approved_at.
create or replace function public.protect_profile_changes()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.id          is distinct from old.id
       or new.email       is distinct from old.email
       or new.is_admin    is distinct from old.is_admin
       or new.is_active   is distinct from old.is_active
       or new.created_at  is distinct from old.created_at
       or new.approved_at is distinct from old.approved_at then
      raise exception 'Only an administrator can change email, role or active status.' using errcode = '42501';
    end if;
  end if;

  if auth.uid() is not null and old.id = auth.uid() then
    if (old.is_admin and not new.is_admin) or (old.is_active and not new.is_active) then
      raise exception 'You cannot remove your own administrator access or deactivate your own account.' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

-- Fills approved_at the first time an account is active. The "z" in the name makes
-- it run AFTER the protection trigger above.
create or replace function public.set_profile_approved_at()
returns trigger
language plpgsql
as $$
begin
  if new.is_active and new.approved_at is null then
    new.approved_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_z_set_approved_at on public.profiles;
create trigger profiles_z_set_approved_at
  before insert or update on public.profiles
  for each row execute function public.set_profile_approved_at();
