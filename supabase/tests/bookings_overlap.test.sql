-- =============================================================================
-- H4 Phase 1 database tests: booking overlap protection.
--
-- DISPOSABLE DATABASES ONLY. Run by supabase/tests/run-db-tests.ps1 against a
-- throwaway local container after all migrations have been applied. Never run
-- this against a hosted project: it creates a schema, an extension and test rows.
--
-- Required psql variables, used by dblink to open the extra connections for the
-- simultaneous-save tests:
--   pw     the throwaway postgres password
--   dbhost the container's own network address. Not 127.0.0.1: the image trusts
--          loopback connections without a password, and dblink only lets
--          non-superusers connect when a password is actually checked.
--
-- Covers D1-D13 and D17 (D14-D16 are run by the PowerShell runner).
-- Every result is recorded in dbtest.results; the file ends by listing them and
-- raising an error if any test failed.
-- =============================================================================

\set ON_ERROR_STOP 1
set client_min_messages = warning;

create extension if not exists dblink with schema extensions;
set search_path = public, extensions;

-- Connection string for the extra dblink connections (throwaway password)
select set_config('dbtest.connstr',
  format('host=%s port=5432 dbname=postgres user=postgres password=%s', :'dbhost', :'pw'), false) is not null as connstr_set;

-- ---------------------------------------------------------------------------
-- Test helpers (in their own schema; usable by the authenticated role)
-- ---------------------------------------------------------------------------
create schema dbtest;
create table dbtest.results (seq serial primary key, id text not null, ok boolean not null, detail text not null);

-- Builds an INSERT for a test booking. Only the columns under test vary.
create function dbtest.ins(p_name text, p_sections text, p_in text, p_out text)
returns text language sql immutable as $$
  select format(
    'insert into public.bookings (guest_name, booking_type_key, sections, check_in, check_out, nights, total_amount) '
    'values (%L, %L, %L::text[], %L::date, %L::date, 1, 1)',
    p_name, 'test', p_sections, p_in, p_out)
$$;

create function dbtest.record(p_id text, p_ok boolean, p_detail text)
returns void language sql as $$
  insert into dbtest.results (id, ok, detail) values (p_id, p_ok, p_detail)
$$;

create function dbtest.check(p_id text, p_cond boolean, p_detail text)
returns void language sql as $$
  select dbtest.record(p_id, coalesce(p_cond, false), p_detail)
$$;

-- The statement must succeed (it is kept).
create function dbtest.expect_ok(p_id text, p_sql text)
returns void language plpgsql as $$
begin
  execute p_sql;
  perform dbtest.record(p_id, true, 'succeeded');
exception when others then
  perform dbtest.record(p_id, false, format('expected success, got %s: %s', sqlstate, sqlerrm));
end $$;

-- The statement must fail with p_state, and the constraint name must match the
-- regular expression p_constraint (NULL = any). The statement's effect is always
-- rolled back, even if it unexpectedly succeeds.
create function dbtest.expect_error(p_id text, p_sql text, p_state text, p_constraint text)
returns void language plpgsql as $$
declare
  v_state text;
  v_msg text;
  v_con text;
begin
  begin
    execute p_sql;
    raise exception using errcode = 'P0099', message = 'dbtest: statement succeeded';
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_msg = message_text, v_con = constraint_name;
  end;
  if v_state = 'P0099' then
    perform dbtest.record(p_id, false, format('expected %s, but the statement succeeded (rolled back)', p_state));
  elsif v_state = p_state and (p_constraint is null or coalesce(v_con, '') ~ p_constraint) then
    perform dbtest.record(p_id, true, format('%s %s', v_state, coalesce(v_con, '')));
  else
    perform dbtest.record(p_id, false, format('expected %s %s, got %s %s: %s',
      p_state, coalesce(p_constraint, ''), v_state, coalesce(v_con, ''), v_msg));
  end if;
end $$;

grant usage on schema dbtest to authenticated;
grant select, insert on dbtest.results to authenticated;
grant usage on sequence dbtest.results_seq_seq to authenticated;
grant execute on all functions in schema dbtest to authenticated;

-- ---------------------------------------------------------------------------
-- D1-D10: single-session behaviour, run as the app's role
-- ---------------------------------------------------------------------------
set role authenticated;

-- D1: same section, overlapping dates
select dbtest.expect_ok('D1 base two-bed 2027-01-10..15', dbtest.ins('D1 base', '{two-bed}', '2027-01-10', '2027-01-15'));
select dbtest.expect_error('D1 inside (12..14)', dbtest.ins('x', '{two-bed}', '2027-01-12', '2027-01-14'), '23P01', '^bookings_no_overlap_two_bed$');
select dbtest.expect_error('D1 overlaps start (09..11)', dbtest.ins('x', '{two-bed}', '2027-01-09', '2027-01-11'), '23P01', '^bookings_no_overlap_two_bed$');
select dbtest.expect_error('D1 overlaps end (14..16)', dbtest.ins('x', '{two-bed}', '2027-01-14', '2027-01-16'), '23P01', '^bookings_no_overlap_two_bed$');
select dbtest.expect_error('D1 contains it (05..20)', dbtest.ins('x', '{two-bed}', '2027-01-05', '2027-01-20'), '23P01', '^bookings_no_overlap_two_bed$');
select dbtest.expect_error('D1 identical dates', dbtest.ins('x', '{two-bed}', '2027-01-10', '2027-01-15'), '23P01', '^bookings_no_overlap_two_bed$');

-- D2: different sections, same dates
select dbtest.expect_ok('D2 big-studio same dates', dbtest.ins('D2 big', '{big-studio}', '2027-01-12', '2027-01-14'));
select dbtest.expect_ok('D2 small-studio same dates', dbtest.ins('D2 small', '{small-studio}', '2027-01-10', '2027-01-15'));

-- D3: a two-section booking conflicts through each of its sections
select dbtest.expect_error('D3 {two-bed,big-studio} vs both', dbtest.ins('x', '{two-bed,big-studio}', '2027-01-13', '2027-01-16'), '23P01', '^bookings_no_overlap_(two_bed|big_studio)$');
select dbtest.expect_ok('D3 base big-studio 2027-02-01..05', dbtest.ins('D3 big', '{big-studio}', '2027-02-01', '2027-02-05'));
select dbtest.expect_error('D3 {two-bed,big-studio} vs big-studio only', dbtest.ins('x', '{two-bed,big-studio}', '2027-02-03', '2027-02-04'), '23P01', '^bookings_no_overlap_big_studio$');
select dbtest.expect_ok('D3 base small-studio 2027-02-10..12', dbtest.ins('D3 small', '{small-studio}', '2027-02-10', '2027-02-12'));
select dbtest.expect_error('D3 {two-bed,small-studio} vs small-studio only', dbtest.ins('x', '{two-bed,small-studio}', '2027-02-11', '2027-02-13'), '23P01', '^bookings_no_overlap_small_studio$');

-- D4: third section is free; four-bed conflicts with every section
select dbtest.expect_ok('D4 {two-bed,big-studio} 2027-03-01..05', dbtest.ins('D4 3bed', '{two-bed,big-studio}', '2027-03-01', '2027-03-05'));
select dbtest.expect_ok('D4 small-studio same dates (third section)', dbtest.ins('D4 small', '{small-studio}', '2027-03-01', '2027-03-05'));
select dbtest.expect_error('D4 four-bed over them', dbtest.ins('x', '{two-bed,big-studio,small-studio}', '2027-03-03', '2027-03-04'), '23P01', '^bookings_no_overlap_(two_bed|big_studio|small_studio)$');
select dbtest.expect_ok('D4 four-bed 2027-04-01..03', dbtest.ins('D4 4bed', '{two-bed,big-studio,small-studio}', '2027-04-01', '2027-04-03'));
select dbtest.expect_error('D4 two-bed vs four-bed', dbtest.ins('x', '{two-bed}', '2027-04-02', '2027-04-03'), '23P01', '^bookings_no_overlap_two_bed$');
select dbtest.expect_error('D4 big-studio vs four-bed', dbtest.ins('x', '{big-studio}', '2027-04-02', '2027-04-03'), '23P01', '^bookings_no_overlap_big_studio$');
select dbtest.expect_error('D4 small-studio vs four-bed', dbtest.ins('x', '{small-studio}', '2027-04-02', '2027-04-03'), '23P01', '^bookings_no_overlap_small_studio$');

-- D5: same-day checkout/check-in is allowed
select dbtest.expect_ok('D5 two-bed starts on D1 checkout (15..20)', dbtest.ins('D5 after', '{two-bed}', '2027-01-15', '2027-01-20'));
select dbtest.expect_ok('D5 two-bed ends on D1 check-in (05..10)', dbtest.ins('D5 before', '{two-bed}', '2027-01-05', '2027-01-10'));
select dbtest.expect_ok('D5 multi-section turnover (03-05..07)', dbtest.ins('D5 3bed after', '{two-bed,big-studio}', '2027-03-05', '2027-03-07'));

-- D6: updates that create an overlap are rejected and leave the row unchanged
select dbtest.expect_error('D6 move check-in into D1',
  $q$update public.bookings set check_in = '2027-01-14' where guest_name = 'D5 after'$q$, '23P01', '^bookings_no_overlap_two_bed$');
select dbtest.check('D6 row unchanged after rejected date update',
  (select check_in = '2027-01-15' and check_out = '2027-01-20' from public.bookings where guest_name = 'D5 after'), 'D5 after still 2027-01-15..20');
select dbtest.expect_error('D6 change sections into D1',
  $q$update public.bookings set sections = '{two-bed}' where guest_name = 'D2 big'$q$, '23P01', '^bookings_no_overlap_two_bed$');
select dbtest.check('D6 row unchanged after rejected sections update',
  (select sections = '{big-studio}' from public.bookings where guest_name = 'D2 big'), 'D2 big still {big-studio}');
select dbtest.expect_error('D6 extend D5 before into D1',
  $q$update public.bookings set check_out = '2027-01-11' where guest_name = 'D5 before'$q$, '23P01', '^bookings_no_overlap_two_bed$');

-- D7: updates that create no overlap are allowed (a booking never clashes with itself)
select dbtest.expect_ok('D7 edit notes', $q$update public.bookings set notes = 'edited' where guest_name = 'D1 base'$q$);
select dbtest.expect_ok('D7 rewrite the same dates', $q$update public.bookings set check_in = '2027-01-10', check_out = '2027-01-15' where guest_name = 'D1 base'$q$);
select dbtest.expect_ok('D7 extend into free days', $q$update public.bookings set check_out = '2027-01-22' where guest_name = 'D5 after'$q$);
select dbtest.expect_ok('D7 change to a free section', $q$update public.bookings set sections = '{small-studio}' where guest_name = 'D3 big'$q$);

-- D8: invalid date ranges (and NULL dates, rejected by NOT NULL)
select dbtest.expect_error('D8 check_out = check_in', dbtest.ins('x', '{two-bed}', '2027-06-01', '2027-06-01'), '23514', '^bookings_check_out_after_check_in$');
select dbtest.expect_error('D8 check_out < check_in', dbtest.ins('x', '{two-bed}', '2027-06-05', '2027-06-01'), '23514', '^bookings_check_out_after_check_in$');
select dbtest.expect_error('D8 update to zero nights',
  $q$update public.bookings set check_out = check_in where guest_name = 'D1 base'$q$, '23514', '^bookings_check_out_after_check_in$');
select dbtest.expect_error('D8 NULL check_in',
  $q$insert into public.bookings (guest_name, booking_type_key, sections, check_in, check_out, nights, total_amount) values ('x', 'test', '{two-bed}', null, '2027-06-02', 1, 1)$q$, '23502', null);
select dbtest.expect_error('D8 NULL check_out',
  $q$insert into public.bookings (guest_name, booking_type_key, sections, check_in, check_out, nights, total_amount) values ('x', 'test', '{two-bed}', '2027-06-01', null, 1, 1)$q$, '23502', null);
select dbtest.expect_error('D8 NULL sections',
  $q$insert into public.bookings (guest_name, booking_type_key, sections, check_in, check_out, nights, total_amount) values ('x', 'test', null, '2027-06-01', '2027-06-02', 1, 1)$q$, '23502', null);

-- D9: invalid section arrays
select dbtest.expect_error('D9 empty array', dbtest.ins('x', '{}', '2027-06-10', '2027-06-11'), '23514', '^bookings_sections_valid$');
select dbtest.expect_error('D9 NULL element', dbtest.ins('x', '{two-bed,NULL}', '2027-06-10', '2027-06-11'), '23514', '^bookings_sections_valid$');
select dbtest.expect_error('D9 only NULL', dbtest.ins('x', '{NULL}', '2027-06-10', '2027-06-11'), '23514', '^bookings_sections_valid$');
select dbtest.expect_error('D9 unknown section', dbtest.ins('x', '{penthouse}', '2027-06-10', '2027-06-11'), '23514', '^bookings_sections_valid$');
select dbtest.expect_error('D9 valid + unknown', dbtest.ins('x', '{two-bed,penthouse}', '2027-06-10', '2027-06-11'), '23514', '^bookings_sections_valid$');
select dbtest.expect_error('D9 wrong case', dbtest.ins('x', '{Two-Bed}', '2027-06-10', '2027-06-11'), '23514', '^bookings_sections_valid$');
select dbtest.expect_error('D9 duplicate', dbtest.ins('x', '{two-bed,two-bed}', '2027-06-10', '2027-06-11'), '23514', '^bookings_sections_valid$');
select dbtest.expect_error('D9 two-dimensional', dbtest.ins('x', '{{big-studio},{small-studio}}', '2027-06-10', '2027-06-11'), '23514', '^bookings_sections_valid$');
select dbtest.expect_error('D9 update to invalid sections',
  $q$update public.bookings set sections = '{two-bed,two-bed}' where guest_name = 'D1 base'$q$, '23514', '^bookings_sections_valid$');

-- D10: every section array the app can produce, plus a different order
select dbtest.expect_ok('D10 {two-bed}', dbtest.ins('D10 1', '{two-bed}', '2027-05-01', '2027-05-02'));
select dbtest.expect_ok('D10 {big-studio}', dbtest.ins('D10 2', '{big-studio}', '2027-05-03', '2027-05-04'));
select dbtest.expect_ok('D10 {small-studio}', dbtest.ins('D10 3', '{small-studio}', '2027-05-05', '2027-05-06'));
select dbtest.expect_ok('D10 {big-studio,small-studio}', dbtest.ins('D10 4', '{big-studio,small-studio}', '2027-05-07', '2027-05-08'));
select dbtest.expect_ok('D10 {two-bed,big-studio}', dbtest.ins('D10 5', '{two-bed,big-studio}', '2027-05-09', '2027-05-10'));
select dbtest.expect_ok('D10 {two-bed,small-studio}', dbtest.ins('D10 6', '{two-bed,small-studio}', '2027-05-11', '2027-05-12'));
select dbtest.expect_ok('D10 {two-bed,big-studio,small-studio}', dbtest.ins('D10 7', '{two-bed,big-studio,small-studio}', '2027-05-13', '2027-05-14'));
select dbtest.expect_ok('D10 {big-studio,two-bed} (other order)', dbtest.ins('D10 8', '{big-studio,two-bed}', '2027-05-15', '2027-05-16'));

reset role;

-- ---------------------------------------------------------------------------
-- D11-D13: simultaneous saves on separate connections (dblink).
-- Ordering is fixed by explicit transactions and locks, never by sleeping, and
-- the waiting is observed directly with pg_blocking_pids / pg_stat_activity.
-- ---------------------------------------------------------------------------

-- Runs one "A holds an uncommitted insert, B inserts a clash" scenario.
-- p_finish is 'commit' or 'rollback'. Records: B waited for A, B's outcome, row count.
create function dbtest.two_session(p_id text, p_finish text,
  p_a_name text, p_a_sections text, p_b_name text, p_b_sections text,
  p_expect_b text, p_expect_constraint text)
returns void language plpgsql as $$
declare
  cs text := current_setting('dbtest.connstr');
  pid_a int;
  pid_b int;
  waited boolean := false;
  b_state text := 'ok';
  b_msg text := '';
  n_a int;
  n_b int;
begin
  perform dblink_connect('a', cs);
  perform dblink_connect('b', cs);
  perform dblink_exec('a', 'set role authenticated');
  perform dblink_exec('b', 'set role authenticated');
  perform dblink_exec('b', $q$set lock_timeout = '30s'$q$);
  select t.pid into pid_a from dblink('a', 'select pg_backend_pid()') as t(pid int);
  select t.pid into pid_b from dblink('b', 'select pg_backend_pid()') as t(pid int);

  -- A: insert inside an open transaction (not committed)
  perform dblink_exec('a', 'begin');
  perform dblink_exec('a', dbtest.ins(p_a_name, p_a_sections, '2027-08-10', '2027-08-15'));

  -- B: clashing insert, sent asynchronously
  perform dblink_send_query('b', dbtest.ins(p_b_name, p_b_sections, '2027-08-12', '2027-08-14') || ' returning id');

  -- B must be blocked by A (observed, up to 5 seconds)
  for i in 1..50 loop
    if pid_a = any (pg_blocking_pids(pid_b)) then
      waited := true;
      exit;
    end if;
    perform pg_sleep(0.1);
  end loop;
  perform dbtest.check(p_id || ': B waits for A', waited and dblink_is_busy('b') = 1,
    format('waited=%s busy=%s', waited, dblink_is_busy('b')));

  perform dblink_exec('a', p_finish);

  -- Collect B's outcome (dblink re-raises B's error with its SQLSTATE)
  begin
    perform * from dblink_get_result('b') as t(id uuid);
  exception when others then
    get stacked diagnostics b_state = returned_sqlstate, b_msg = message_text;
  end;
  perform * from dblink_get_result('b', false) as t(id uuid);  -- drain

  if p_expect_b = 'ok' then
    perform dbtest.check(p_id || ': B succeeds', b_state = 'ok', format('B: %s %s', b_state, b_msg));
  else
    perform dbtest.check(p_id || ': B fails with ' || p_expect_b,
      b_state = p_expect_b and b_msg like '%' || p_expect_constraint || '%', format('B: %s %s', b_state, b_msg));
  end if;

  select count(*) into n_a from public.bookings where guest_name = p_a_name;
  select count(*) into n_b from public.bookings where guest_name = p_b_name;
  if p_finish = 'commit' then
    perform dbtest.check(p_id || ': only A saved', n_a = 1 and n_b = 0, format('A rows=%s B rows=%s', n_a, n_b));
  else
    perform dbtest.check(p_id || ': only B saved', n_a = 0 and n_b = 1, format('A rows=%s B rows=%s', n_a, n_b));
  end if;

  perform dblink_disconnect('a');
  perform dblink_disconnect('b');
end $$;

-- D11: A commits -> B must fail
select dbtest.two_session('D11', 'commit', 'D11 A', '{two-bed}', 'D11 B', '{two-bed}', '23P01', 'bookings_no_overlap_two_bed');
delete from public.bookings where guest_name like 'D11 %';

-- D11b: two-section A vs one of its sections in B
select dbtest.two_session('D11b', 'commit', 'D11b A', '{two-bed,big-studio}', 'D11b B', '{big-studio}', '23P01', 'bookings_no_overlap_big_studio');
delete from public.bookings where guest_name like 'D11b %';

-- D12: A rolls back -> B must succeed
select dbtest.two_session('D12', 'rollback', 'D12 A', '{two-bed}', 'D12 B', '{two-bed}', 'ok', null);
delete from public.bookings where guest_name like 'D12 %';

-- D13: about 20 simultaneous clashing inserts; exactly one may succeed.
do $$
declare
  cs text := current_setting('dbtest.connstr');
  n int := 20;
  pids int[] := '{}';
  p int;
  waiting int := 0;
  wins int := 0;
  losses int := 0;
  bad text := '';
  winner text := '';
  got int;
  err text;
  rows_saved int;
begin
  -- Gate: hold a lock that blocks inserts until every contender is queued
  perform dblink_connect('g', cs);
  perform dblink_exec('g', 'begin');
  perform dblink_exec('g', 'lock table public.bookings in share row exclusive mode');

  for i in 1..n loop
    perform dblink_connect('c' || i, cs);
    perform dblink_exec('c' || i, 'set role authenticated');
    perform dblink_exec('c' || i, $q$set lock_timeout = '30s'$q$);
    select t.pid into p from dblink('c' || i, 'select pg_backend_pid()') as t(pid int);
    pids := pids || p;
    -- All overlap the night of 2027-09-11 (ranges shifted slightly)
    perform dblink_send_query('c' || i, dbtest.ins(format('D13 %s', i), '{two-bed}',
      (date '2027-09-10' + (i % 2))::text, (date '2027-09-12' + (i % 3))::text) || ' returning id');
  end loop;

  -- Every contender must be waiting on the gate's lock
  for k in 1..100 loop
    select count(*) into waiting from pg_stat_activity
    where pid = any (pids) and wait_event_type = 'Lock';
    exit when waiting = n;
    perform pg_sleep(0.1);
  end loop;
  perform dbtest.check('D13: all contenders queued together', waiting = n, format('%s of %s waiting', waiting, n));

  -- Release them all at once
  perform dblink_exec('g', 'commit');
  perform dblink_disconnect('g');

  for i in 1..n loop
    select count(*) into got from dblink_get_result('c' || i, false) as t(id uuid);
    err := dblink_error_message('c' || i);
    perform * from dblink_get_result('c' || i, false) as t(id uuid);  -- drain
    if got = 1 and err = 'OK' then
      wins := wins + 1;
      winner := format('D13 %s', i);
    elsif err like '%bookings_no_overlap_two_bed%' then
      losses := losses + 1;
    else
      bad := bad || format(' [c%s: rows=%s err=%s]', i, got, err);
    end if;
    perform dblink_disconnect('c' || i);
  end loop;

  select count(*) into rows_saved from public.bookings where guest_name like 'D13 %';
  perform dbtest.check('D13: exactly one insert succeeded', wins = 1, format('wins=%s winner=%s', wins, winner));
  perform dbtest.check('D13: all others rejected by the overlap constraint', losses = n - 1 and bad = '',
    format('losses=%s%s', losses, bad));
  perform dbtest.check('D13: exactly one row saved', rows_saved = 1, format('rows=%s', rows_saved));
end $$;
delete from public.bookings where guest_name like 'D13 %';

-- ---------------------------------------------------------------------------
-- D17: the read-only pre-check query 4 flags exactly the invalid array shapes.
-- Same expression as the migration's CHECK, on a scratch table without it.
-- ---------------------------------------------------------------------------
create table dbtest.precheck_rows (id int, sections text[] not null);
insert into dbtest.precheck_rows values
  (1, '{two-bed}'), (2, '{big-studio,two-bed}'), (3, '{two-bed,two-bed}'),
  (4, '{{big-studio},{small-studio}}'), (5, '{two-bed,NULL}'), (6, '{}'),
  (7, '{penthouse}'), (8, '{NULL}'), (9, '{two-bed,big-studio,small-studio}');

select dbtest.check('D17 pre-check query 4 flags exactly the invalid rows',
  (select array_agg(id order by id) from dbtest.precheck_rows
   where not (
     case
       when array_ndims(sections) is distinct from 1 then false
       when array_position(sections, null) is not null then false
       when not (sections <@ array['two-bed', 'big-studio', 'small-studio']::text[]) then false
       else cardinality(sections) =
              ('two-bed' = any (sections))::int + ('big-studio' = any (sections))::int + ('small-studio' = any (sections))::int
     end
   )) = '{3,4,5,6,7,8}'::int[],
  'expected ids 3,4,5,6,7,8');

-- ---------------------------------------------------------------------------
-- Results
-- ---------------------------------------------------------------------------
\pset footer off
select case when ok then 'PASS' else 'FAIL' end as result, id, detail from dbtest.results order by seq;

do $$
declare
  total int;
  failed int;
begin
  select count(*), count(*) filter (where not ok) into total, failed from dbtest.results;
  raise warning 'DBTEST SUMMARY: % passed, % failed, % total', total - failed, failed, total;
  if failed > 0 then
    raise exception 'DBTEST: % test(s) failed', failed;
  end if;
end $$;
