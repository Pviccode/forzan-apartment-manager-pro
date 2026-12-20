-- =============================================================================
-- Forzan baseline: application-owned schema in `public`, as it exists in PRODUCTION.
--
-- Source: read-only pg_dump (--schema-only --schema=public) and catalog report
-- taken from production on 2026-12-20 (PostgreSQL 17.12).
-- See supabase/BASELINE.md for scope, exclusions and the known prod/dev difference.
--
-- This migration is a RECORD of the existing schema. It must NOT be executed
-- against the existing hosted projects; it is to be marked as applied there with
-- `supabase migration repair --status applied <version>` (separate approval).
-- It deliberately uses plain CREATE TABLE (no IF NOT EXISTS) so that an
-- accidental run against a database that already has these tables fails
-- immediately instead of partially applying.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- Dependency: uuid_generate_v4() is used for primary-key defaults.
-- Supabase pre-installs uuid-ossp in the `extensions` schema; this is a no-op
-- wherever it already exists.
-- -----------------------------------------------------------------------------
create extension if not exists "uuid-ossp" with schema extensions;


-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------
create table public.bookings (
    id               uuid                     default extensions.uuid_generate_v4() not null,
    guest_name       text                                                           not null,
    guest_phone      text                     default ''::text                      not null,
    booking_type_key text                                                           not null,
    sections         text[]                                                         not null,
    is_partial       boolean                  default false                         not null,
    bed_count        integer                  default 1                             not null,
    check_in         date                                                           not null,
    check_out        date                                                           not null,
    nights           integer                                                        not null,
    total_amount     numeric                                                        not null,
    notes            text                     default ''::text                      not null,
    created_at       timestamp with time zone default now()                         not null,
    updated_at       timestamp with time zone
);

create table public.closures (
    id         uuid                     default extensions.uuid_generate_v4() not null,
    section_id text                                                           not null,
    from_date  date                                                           not null,
    until_date date                                                           not null,
    reason     text                     default ''::text                      not null,
    created_at timestamp with time zone default now()                         not null
);

create table public.payments (
    id           uuid                     default extensions.uuid_generate_v4() not null,
    booking_id   uuid                                                           not null,
    amount       numeric                                                        not null,
    payment_type text                     default 'deposit'::text               not null,
    recorded_at  timestamp with time zone default now()                         not null,
    constraint payments_payment_type_check
        check (payment_type = any (array['full'::text, 'deposit'::text, 'additional'::text, 'final'::text]))
);

create table public.settings (
    key   text  not null,
    value jsonb not null
);


-- -----------------------------------------------------------------------------
-- Primary keys and foreign key
-- -----------------------------------------------------------------------------
alter table only public.bookings add constraint bookings_pkey primary key (id);
alter table only public.closures add constraint closures_pkey primary key (id);
alter table only public.payments add constraint payments_pkey primary key (id);
alter table only public.settings add constraint settings_pkey primary key (key);

alter table only public.payments
    add constraint payments_booking_id_fkey
    foreign key (booking_id) references public.bookings (id) on delete cascade;


-- -----------------------------------------------------------------------------
-- Row Level Security and policies (unchanged from production)
-- -----------------------------------------------------------------------------
alter table public.bookings enable row level security;
alter table public.closures enable row level security;
alter table public.payments enable row level security;
alter table public.settings enable row level security;

create policy bookings_authenticated on public.bookings to authenticated using (true) with check (true);
create policy closures_authenticated on public.closures to authenticated using (true) with check (true);
create policy payments_authenticated on public.payments to authenticated using (true) with check (true);
create policy settings_authenticated on public.settings to authenticated using (true) with check (true);


-- -----------------------------------------------------------------------------
-- Schema privileges on `public` (as in production; these are also the Supabase
-- platform defaults, so they are no-ops on a standard Supabase database).
-- -----------------------------------------------------------------------------
grant usage on schema public to postgres;
grant usage on schema public to anon;
grant usage on schema public to authenticated;
grant usage on schema public to service_role;


-- -----------------------------------------------------------------------------
-- Table privileges: EXACTLY as in production.
--
-- Each table is first reset for the API roles, so the result does not depend on
-- whatever default privileges the target database happens to have, then the
-- production privileges are granted.
--
-- NOTE (production behaviour, intentionally preserved):
--   * anon has ALL privileges on every table (RLS still allows anon no rows,
--     because the only policies are for `authenticated`).
--     The development project differs: anon there has only
--     REFERENCES, TRIGGER, TRUNCATE, MAINTAIN. See supabase/BASELINE.md.
--   * service_role has only REFERENCES, TRIGGER, TRUNCATE, MAINTAIN (no
--     SELECT/INSERT/UPDATE/DELETE) in both projects.
-- -----------------------------------------------------------------------------
revoke all on table public.bookings from anon, authenticated, service_role;
grant all on table public.bookings to anon;
grant all on table public.bookings to authenticated;
grant references, trigger, truncate, maintain on table public.bookings to service_role;

revoke all on table public.closures from anon, authenticated, service_role;
grant all on table public.closures to anon;
grant all on table public.closures to authenticated;
grant references, trigger, truncate, maintain on table public.closures to service_role;

revoke all on table public.payments from anon, authenticated, service_role;
grant all on table public.payments to anon;
grant all on table public.payments to authenticated;
grant references, trigger, truncate, maintain on table public.payments to service_role;

revoke all on table public.settings from anon, authenticated, service_role;
grant all on table public.settings to anon;
grant all on table public.settings to authenticated;
grant references, trigger, truncate, maintain on table public.settings to service_role;


-- -----------------------------------------------------------------------------
-- Default privileges for NEW objects created by `postgres` in `public`
-- (identical in production and development):
--   tables:    postgres ALL; anon/authenticated/service_role only
--              REFERENCES, TRIGGER, TRUNCATE, MAINTAIN
--   sequences: postgres only
--   functions: postgres only (in-schema entry; PUBLIC EXECUTE from the
--              PostgreSQL built-in global default is not affected)
-- Consequence: every future table needs explicit GRANTs for the API roles.
--
-- Default privileges FOR ROLE supabase_admin are platform-managed and are
-- intentionally not set here (see supabase/BASELINE.md).
-- -----------------------------------------------------------------------------
alter default privileges for role postgres in schema public grant all on tables to postgres;
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public grant references, trigger, truncate, maintain on tables to anon, authenticated, service_role;

alter default privileges for role postgres in schema public grant all on sequences to postgres;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated, service_role;

alter default privileges for role postgres in schema public grant all on functions to postgres;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated, service_role;
