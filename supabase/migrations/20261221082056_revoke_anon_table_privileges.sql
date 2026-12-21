-- =============================================================================
-- Revoke all `anon` privileges on the four application tables.
--
-- Before: production granted anon ALL (SELECT, INSERT, UPDATE, DELETE, TRUNCATE,
-- REFERENCES, TRIGGER, MAINTAIN); development granted anon TRUNCATE, REFERENCES,
-- TRIGGER, MAINTAIN. After: anon has no privileges on these tables in either.
--
-- RLS already gave anon no rows (policies exist only for `authenticated`), so
-- the application is unaffected; this removes the reliance on RLS alone and
-- removes TRUNCATE, which RLS does not restrict.
--
-- Not changed: RLS settings, policies, authenticated and service_role
-- privileges, schema privileges, default privileges.
--
-- Rollback for PRODUCTION (restores the previous production state):
--   grant all on table public.bookings to anon;
--   grant all on table public.closures to anon;
--   grant all on table public.payments to anon;
--   grant all on table public.settings to anon;
--
-- Rollback for DEVELOPMENT (restores the previous development state):
--   grant references, trigger, truncate, maintain on table public.bookings to anon;
--   grant references, trigger, truncate, maintain on table public.closures to anon;
--   grant references, trigger, truncate, maintain on table public.payments to anon;
--   grant references, trigger, truncate, maintain on table public.settings to anon;
-- =============================================================================

revoke all on table public.bookings from anon;
revoke all on table public.closures from anon;
revoke all on table public.payments from anon;
revoke all on table public.settings from anon;

-- Safety check: fail (and roll back) if anon still has any effective table or
-- column privilege (including via PUBLIC or role membership), or if
-- authenticated lost CRUD on any of the four tables.
do $$
declare
  t text;
begin
  foreach t in array array['bookings', 'closures', 'payments', 'settings'] loop
    if has_table_privilege('anon', 'public.' || t,
         'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN')
       or has_any_column_privilege('anon', 'public.' || t,
         'SELECT, INSERT, UPDATE, REFERENCES') then
      raise exception 'anon still has privileges on public.%', t;
    end if;
    if not (has_table_privilege('authenticated', 'public.' || t, 'select')
        and has_table_privilege('authenticated', 'public.' || t, 'insert')
        and has_table_privilege('authenticated', 'public.' || t, 'update')
        and has_table_privilege('authenticated', 'public.' || t, 'delete')) then
      raise exception 'authenticated lost CRUD on public.%', t;
    end if;
  end loop;
end $$;
