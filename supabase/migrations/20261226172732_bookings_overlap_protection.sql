-- =============================================================================
-- H4 Phase 1: database-level protection against overlapping bookings.
--
-- Until now, booking clashes were only checked in the app before saving, so two
-- saves at nearly the same moment (or any write that skips the app's check)
-- could double-book a section. These constraints make the database reject them.
--
-- Added on public.bookings:
--   * bookings_no_overlap_two_bed / _big_studio / _small_studio
--       One partial exclusion constraint per physical section. Each covers only
--       bookings that include that section, and rejects two such bookings whose
--       stays overlap. A booking with two or three sections is covered by each
--       of its sections' constraints. Stays are [check_in, check_out): the
--       check-out day is not occupied, so same-day checkout/check-in is allowed.
--       Built-in GiST range support only; no extension is needed.
--   * bookings_check_out_after_check_in
--       A zero-night stay would be an empty range, which overlaps nothing.
--   * bookings_sections_valid
--       sections must be a one-dimensional array of distinct known sections
--       with no NULLs, so no booking can sit outside every section constraint.
--
-- check_in, check_out and sections are already NOT NULL (baseline), which is
-- what rejects NULL values; a CHECK alone would let NULL pass.
--
-- Not changed: data, columns, closures, payments, settings, RLS, policies,
-- privileges. Closure overlaps are not covered here (H4 Phase 2).
--
-- Errors raised by these constraints:
--   23P01 exclusion_violation  (message names bookings_no_overlap_<section>)
--   23514 check_violation      (message names the CHECK constraint)
--
-- Apply with `supabase db push`. Supabase CLI 3.7.0 runs this file and its
-- migration-history insert as one transaction. Do NOT add BEGIN/COMMIT here
-- (the CLI would then run statements one at a time, outside that transaction).
--
-- Rollback (no data changes):
--   alter table public.bookings drop constraint if exists bookings_no_overlap_two_bed;
--   alter table public.bookings drop constraint if exists bookings_no_overlap_big_studio;
--   alter table public.bookings drop constraint if exists bookings_no_overlap_small_studio;
--   alter table public.bookings drop constraint if exists bookings_sections_valid;
--   alter table public.bookings drop constraint if exists bookings_check_out_after_check_in;
-- =============================================================================

-- Fail quickly instead of making app requests queue behind this migration's lock
set local lock_timeout = '5s';

alter table public.bookings
  add constraint bookings_check_out_after_check_in
  check (check_out > check_in);

-- CASE fixes the evaluation order (the order of AND is not defined in SQL):
--   1. exactly one dimension: rejects multidimensional arrays and '{}'
--      (an empty array has no dimensions, so array_ndims returns NULL)
--   2. no NULL elements
--   3. only known sections
--   4. no duplicates: with 1-3 already true, the element count equals the
--      number of distinct known sections present only if nothing repeats
-- Every branch is a definite true/false, so the CHECK never evaluates to NULL.
alter table public.bookings
  add constraint bookings_sections_valid
  check (
    case
      when array_ndims(sections) is distinct from 1 then false
      when array_position(sections, null) is not null then false
      when not (sections <@ array['two-bed', 'big-studio', 'small-studio']::text[]) then false
      else cardinality(sections) =
             ('two-bed'      = any (sections))::int
           + ('big-studio'   = any (sections))::int
           + ('small-studio' = any (sections))::int
    end
  );

alter table public.bookings
  add constraint bookings_no_overlap_two_bed
  exclude using gist ((daterange(check_in, check_out, '[)')) with &&)
  where ('two-bed' = any (sections));

alter table public.bookings
  add constraint bookings_no_overlap_big_studio
  exclude using gist ((daterange(check_in, check_out, '[)')) with &&)
  where ('big-studio' = any (sections));

alter table public.bookings
  add constraint bookings_no_overlap_small_studio
  exclude using gist ((daterange(check_in, check_out, '[)')) with &&)
  where ('small-studio' = any (sections));

-- Safety check: fail (and roll back) unless all five constraints exist,
-- are validated and have the expected kind.
do $$
declare
  n integer;
begin
  select count(*) into n
  from pg_catalog.pg_constraint
  where conrelid = 'public.bookings'::regclass
    and convalidated
    and (
      (contype = 'c' and conname in (
        'bookings_check_out_after_check_in',
        'bookings_sections_valid'))
      or (contype = 'x' and conname in (
        'bookings_no_overlap_two_bed',
        'bookings_no_overlap_big_studio',
        'bookings_no_overlap_small_studio'))
    );
  if n <> 5 then
    raise exception 'H4 Phase 1: expected 5 booking constraints, found %', n;
  end if;
end $$;
