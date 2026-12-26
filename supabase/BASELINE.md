# Database baseline

`migrations/20261220211542_baseline_production_schema.sql` records the application schema
**as it existed in production** on 2026-12-20 (PostgreSQL 17.12). It is the starting point for
all future migrations.

**Do not run it against the existing hosted projects.** Both already contain this schema. The
baseline was recorded as applied in development and production with
`supabase migration repair --status applied 20261220211542`, without executing its SQL. The
migration uses plain `CREATE TABLE`, so an accidental run against an existing database fails on
the first table.

Migration status (migration history of both projects verified with `migration list` on 2026-12-26):

| Migration | Development | Production |
|---|---|---|
| `20261220211542` baseline | Recorded as applied (via repair) | Recorded as applied (via repair) |
| `20261221082056` revoke anon privileges | Applied with `db push` | Applied with `db push` |
| `20261226172732` bookings overlap protection | Applied with `db push` (2026-12-26); 5 constraints validated | Applied with `db push` (2026-12-26); 5 constraints validated |

In both projects, `anon` has no privileges on the four application tables.

`20261226172732` adds database-level double-booking protection: one exclusion constraint per
section, plus checks on booking dates and sections. Run pre-check queries 1–4 before pushing it
to either project. They must return no rows. Its rollback statements are in the migration's
header. The local disposable-database tests are in `tests/` (`tests/run-db-tests.ps1`, needs
Docker); they never contact a hosted project.

## Source

- Read-only `pg_dump --schema-only --schema=public` of production and development.
- A read-only catalog report covering: extensions, schema/table/default privileges, RLS, policies,
  indexes, functions, triggers, views, publications and event triggers.
- The exports are kept outside the repository. They contain no row data.

## Included

| Object | Details |
|---|---|
| Tables | `bookings`, `closures`, `payments`, `settings`: all columns, types, defaults, NOT NULL |
| Constraints | 4 primary keys; `payments_booking_id_fkey` (ON DELETE CASCADE); `payments_payment_type_check` |
| Indexes | Only the primary-key indexes exist; they are created by the constraints |
| RLS | Enabled (not forced) on all 4 tables |
| Policies | `<table>_authenticated`: permissive, ALL commands, `TO authenticated USING (true) WITH CHECK (true)` |
| Schema privileges | USAGE on `public` for postgres, anon, authenticated, service_role |
| Table privileges | Exactly as in production (below) |
| Default privileges | Those for role `postgres` in `public` (below) |
| Dependency | `create extension if not exists "uuid-ossp" with schema extensions` (for `uuid_generate_v4()`) |

There are no functions, triggers, views or realtime publications in `public` in either project.

## Privileges, as in production

| Role | Table privileges (all 4 tables) |
|---|---|
| anon | ALL |
| authenticated | ALL |
| service_role | REFERENCES, TRIGGER, TRUNCATE, MAINTAIN only |
| postgres | owner |

This table shows the state recorded by the baseline. Since `20261221082056`, `anon` has no
privileges on these tables (see "Known differences" below).

Default privileges for objects that `postgres` creates in `public`:
- **tables:** anon, authenticated and service_role get only REFERENCES, TRIGGER, TRUNCATE, MAINTAIN
- **sequences and functions:** postgres only

This means **every new table needs explicit GRANTs** before the app can use it.

## Known differences between production and development

1. **anon table privileges (resolved 2026-12-21).** The baseline follows **production** as it was
   on 2026-12-20, when `anon` had ALL on the four tables. Development then granted `anon` only
   REFERENCES, TRIGGER, TRUNCATE, MAINTAIN.
   - `20261221082056_revoke_anon_table_privileges.sql` revokes all `anon` privileges on the four
     tables. It was applied to **development** and then to **production** on 2026-12-21.
   - Both projects now match: `anon` has **no** privileges on these tables. Anonymous API requests
     return `42501` (permission denied) in both.
2. **`supabase_vault`** is 0.3.1 in production and 0.3.2 in development. This extension is
   platform-managed and outside the scope of application migrations.

## Production behaviour worth knowing

- `service_role` cannot SELECT, INSERT, UPDATE or DELETE the application tables in either
  project. A future server-side function that uses the service-role key, such as user invites,
  will need explicit grants.
- New tables get no read or write access for the API roles automatically (see default privileges above).

## Intentionally excluded

- Supabase-managed schemas: `auth`, `storage`, `realtime`, `vault`, `graphql`, `graphql_public`,
  `extensions` and their objects.
- The 6 platform event triggers (`issue_*`, `pgrst_*`).
- `CREATE SCHEMA public` and its comment (the schema already exists).
- Default privileges `FOR ROLE supabase_admin`, which are platform-managed and require that role.
- Other extensions (`pgcrypto`, `pg_stat_statements`, `supabase_vault`); the application does not depend on them.
- Ownership statements (tables are owned by `postgres`, the role that runs migrations).
- All data, secrets, connection details and project identifiers.
- Auth settings such as sign-up being disabled; these are dashboard settings, not schema.
