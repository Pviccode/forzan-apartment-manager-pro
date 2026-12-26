<#
.SYNOPSIS
  Runs the database tests for the Forzan migrations in a throwaway local
  PostgreSQL container, then removes it.

.DESCRIPTION
  DISPOSABLE LOCAL DATABASE ONLY. This script never connects to a hosted
  Supabase project. It:
    1. Starts one uniquely named container from the pinned Supabase Postgres
       image (PostgreSQL 17.12, the same version as production), published on
       127.0.0.1 only, with a random throwaway password.
    2. Applies the migrations with the project's own Supabase CLI
       (`supabase db push`), so the real apply method is tested.
    3. D14: applies the H4 migration over deliberately clashing data and checks
       that it fails and leaves nothing behind; then applies it cleanly.
    4. D16: compares the public-schema catalog before and after the migration.
    5. Runs supabase/tests/bookings_overlap.test.sql (D1-D13, D17).
    6. D15: runs the rollback statements documented in the migration header.
    7. Always removes the container and its temporary files.

  Exit code 0 = all tests passed; 1 = a test failed or the run could not finish.

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File supabase/tests/run-db-tests.ps1
#>
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 2

# PostgreSQL 17.12, pinned by digest (the same image the backup tooling verifies)
$Image    = 'public.ecr.aws/supabase/postgres@sha256:284152f16ba3f38a86092f53e7b9b7a42a32d01ef9f1f23d430413a1af3b22a5'
$RepoRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$MigDir   = Join-Path $RepoRoot 'supabase\migrations'
$TestSql  = Join-Path $PSScriptRoot 'bookings_overlap.test.sql'
$CliJs    = Join-Path $RepoRoot 'node_modules\supabase\dist\supabase.js'

$RunId     = -join ((1..8) | ForEach-Object { '{0:x}' -f (Get-Random -Maximum 16) })
$Container = "forzan-dbtest-$RunId"
$WorkDir   = Join-Path ([IO.Path]::GetTempPath()) "forzan-dbtest-$RunId"
$Results   = New-Object System.Collections.Generic.List[object]
$script:Secret = $null

function Add-TestResult([string]$Id, [bool]$Ok, [string]$Detail) {
    $Results.Add([pscustomobject]@{ Result = $(if ($Ok) { 'PASS' } else { 'FAIL' }); Id = $Id; Detail = $Detail })
}

# Hides the throwaway password in anything printed
function Format-Safe([string]$Text) {
    if ($script:Secret) { return $Text.Replace($script:Secret, '***') }
    return $Text
}

# Runs a native command without PowerShell turning its stderr into errors.
# Returns @{ Code = exit code; Out = combined output as one string }.
function Invoke-Native([string]$File, [string[]]$Arguments) {
    $old = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        $out = & $File @Arguments 2>&1 | ForEach-Object { "$_" }
        $code = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $old
    }
    return @{ Code = $code; Out = (($out | Out-String).TrimEnd()) }
}

# Runs SQL inside the container (written to a file and copied in, so quoting
# and encoding are never an issue). Extra psql arguments can be passed.
function Invoke-ContainerSql([string]$Sql, [string[]]$ExtraArgs = @(), [switch]$AllowFailure) {
    $local = Join-Path $WorkDir ("q-" + [guid]::NewGuid().ToString('N') + '.sql')
    [IO.File]::WriteAllText($local, $Sql, (New-Object System.Text.UTF8Encoding $false))
    $r = Invoke-Native 'docker' @('cp', $local, "${Container}:/tmp/q.sql")
    if ($r.Code -ne 0) { throw "docker cp failed: $($r.Out)" }
    $args2 = @('exec', '-e', "PGPASSWORD=$script:Secret", $Container, 'psql', '-h', '127.0.0.1', '-U', 'postgres',
               '-d', 'postgres', '-X', '-q', '-A', '-t', '-F', '|', '-v', 'ON_ERROR_STOP=1') + $ExtraArgs + @('-f', '/tmp/q.sql')
    $r = Invoke-Native 'docker' $args2
    Remove-Item $local -Force
    if ($r.Code -ne 0 -and -not $AllowFailure) { throw "SQL failed: $(Format-Safe $r.Out)" }
    return $r
}

function Invoke-CliPush {
    $url = "postgresql://postgres:$($script:Secret)@127.0.0.1:$($script:Port)/postgres?sslmode=disable"
    return Invoke-Native $script:NodeExe @($CliJs, 'db', 'push', '--workdir', $WorkDir, '--skip-vault', '--yes', "--remote=$url")
}

function Get-ScalarSql([string]$Sql) {
    return (Invoke-ContainerSql $Sql).Out.Trim()
}

# Public-schema catalog: constraints, indexes, policies, RLS flags, grants, columns
# (definitions are flattened to one line each so every entry is one output line)
$CatalogSql = @'
select 'constraint|' || conrelid::regclass || '|' || conname || '|' || regexp_replace(pg_get_constraintdef(oid), '\s+', ' ', 'g')
  from pg_constraint where connamespace = 'public'::regnamespace
union all
select 'index|' || indrelid::regclass || '|' || indexrelid::regclass || '|' || regexp_replace(pg_get_indexdef(indexrelid), '\s+', ' ', 'g')
  from pg_index where indrelid in (select oid from pg_class where relnamespace = 'public'::regnamespace)
union all
select 'policy|' || tablename || '|' || policyname || '|' || cmd || '|' || array_to_string(roles, ',')
       || '|' || regexp_replace(coalesce(qual, ''), '\s+', ' ', 'g') || '|' || regexp_replace(coalesce(with_check, ''), '\s+', ' ', 'g')
  from pg_policies where schemaname = 'public'
union all
select 'rls|' || relname || '|' || relrowsecurity || '|' || relforcerowsecurity
  from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'
union all
select 'grant|' || table_name || '|' || grantee || '|' || privilege_type
  from information_schema.role_table_grants where table_schema = 'public'
union all
select 'column|' || table_name || '|' || column_name || '|' || data_type || '|' || is_nullable || '|' || coalesce(column_default, '')
  from information_schema.columns where table_schema = 'public'
order by 1;
'@

$H4Constraints = @('bookings_check_out_after_check_in', 'bookings_sections_valid',
                   'bookings_no_overlap_two_bed', 'bookings_no_overlap_big_studio', 'bookings_no_overlap_small_studio')
$CountH4Sql = "select count(*) from pg_constraint where conrelid = 'public.bookings'::regclass and conname in ('" + ($H4Constraints -join "','") + "');"
$CountExtraIndexSql = "select count(*) from pg_index where indrelid = 'public.bookings'::regclass and not indisprimary;"

$exitCode = 1
try {
    # ---- Preconditions -------------------------------------------------------
    foreach ($p in @($MigDir, $TestSql, $CliJs)) { if (-not (Test-Path $p)) { throw "Missing: $p" } }
    # Resolve node.exe explicitly (a bare 'node' can resolve to an unrelated file on Windows)
    $script:NodeExe = (Get-Command 'node.exe' -CommandType Application -ErrorAction Stop | Select-Object -First 1).Source
    $h4 = @(Get-ChildItem $MigDir -Filter '*_bookings_overlap_protection.sql')
    if ($h4.Count -ne 1) { throw "Expected exactly one *_bookings_overlap_protection.sql migration, found $($h4.Count)" }
    $h4File = $h4[0]
    $h4Version = $h4File.Name.Split('_')[0]
    $preH4 = @(Get-ChildItem $MigDir -Filter '*.sql' | Where-Object { $_.Name -lt $h4File.Name } | Sort-Object Name)
    $rollback = @(Get-Content $h4File.FullName | ForEach-Object {
        if ($_ -match '^--\s+(alter table public\.bookings drop constraint if exists \S+;)\s*$') { $Matches[1] } })
    if ($rollback.Count -ne 5) { throw "Expected 5 rollback statements in the migration header, found $($rollback.Count)" }

    # ---- Throwaway container ---------------------------------------------------
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $bytes = New-Object byte[] 24
    $rng.GetBytes($bytes)
    $script:Secret = -join ($bytes | ForEach-Object { $_.ToString('x2') })
    $listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, 0)
    $listener.Start()
    $script:Port = $listener.LocalEndpoint.Port
    $listener.Stop()

    New-Item -ItemType Directory -Path (Join-Path $WorkDir 'supabase\migrations') -Force | Out-Null
    $env:DO_NOT_TRACK = '1'

    Write-Host "Starting throwaway container $Container on 127.0.0.1:$($script:Port) ..."
    $r = Invoke-Native 'docker' @('run', '-d', '--name', $Container, '--label', 'forzan.dbtest=1',
                                  '-e', "POSTGRES_PASSWORD=$($script:Secret)", '-p', "127.0.0.1:$($script:Port):5432", $Image)
    if ($r.Code -ne 0) { throw "docker run failed: $(Format-Safe $r.Out)" }

    # Wait until the server answers several times in a row (the image restarts once during init)
    $ok = 0
    for ($i = 0; $i -lt 120 -and $ok -lt 3; $i++) {
        $t = Invoke-Native 'docker' @('exec', '-e', "PGPASSWORD=$($script:Secret)", $Container, 'psql', '-h', '127.0.0.1',
                                      '-U', 'postgres', '-d', 'postgres', '-X', '-A', '-t', '-c', 'select 1')
        if ($t.Code -eq 0 -and $t.Out.Trim() -eq '1') { $ok++ } else { $ok = 0 }
        Start-Sleep -Seconds 1
    }
    if ($ok -lt 3) { throw 'The database did not become ready in time' }
    $ver = Get-ScalarSql 'show server_version;'
    Write-Host "PostgreSQL $ver ready."

    # ---- Migrations before H4 ------------------------------------------------
    foreach ($f in $preH4) { Copy-Item $f.FullName (Join-Path $WorkDir 'supabase\migrations') }
    $r = Invoke-CliPush
    if ($r.Code -ne 0) { throw "db push of the earlier migrations failed: $(Format-Safe $r.Out)" }
    Write-Host "Applied $($preH4.Count) earlier migration(s) with supabase db push."
    $catalogBefore = @((Invoke-ContainerSql $CatalogSql).Out -split "`r?`n" | Where-Object { $_ })

    # ---- D14: migration over clashing data must fail and leave nothing ------------
    Invoke-ContainerSql @'
insert into public.bookings (guest_name, booking_type_key, sections, check_in, check_out, nights, total_amount) values
  ('D14 clash 1', 'test', '{two-bed}', '2027-01-10', '2027-01-15', 5, 1),
  ('D14 clash 2', 'test', '{two-bed}', '2027-01-12', '2027-01-14', 2, 1);
'@ | Out-Null
    Copy-Item $h4File.FullName (Join-Path $WorkDir 'supabase\migrations')
    $r = Invoke-CliPush
    Add-TestResult 'D14 push over clashing data fails' ($r.Code -ne 0 -and $r.Out -match '23P01') ("exit=$($r.Code)")
    $n = [int](Get-ScalarSql $CountH4Sql)
    Add-TestResult 'D14 no H4 constraints left behind' ($n -eq 0) "constraints=$n"
    $n = [int](Get-ScalarSql $CountExtraIndexSql)
    Add-TestResult 'D14 no H4 indexes left behind' ($n -eq 0) "indexes=$n"
    $n = [int](Get-ScalarSql "select count(*) from supabase_migrations.schema_migrations where version = '$h4Version';")
    Add-TestResult 'D14 no history row recorded' ($n -eq 0) "history rows=$n"
    $n = [int](Get-ScalarSql "select count(*) from public.bookings where guest_name like 'D14 %';")
    Add-TestResult 'D14 existing rows untouched' ($n -eq 2) "rows=$n"

    # Remove the clash and apply for real
    Invoke-ContainerSql "delete from public.bookings where guest_name like 'D14 %';" | Out-Null
    $r = Invoke-CliPush
    Add-TestResult 'D14 push succeeds once the clash is removed' ($r.Code -eq 0) ("exit=$($r.Code)")
    if ($r.Code -ne 0) { throw "db push of the H4 migration failed: $(Format-Safe $r.Out)" }
    $n = [int](Get-ScalarSql ($CountH4Sql.TrimEnd(';') + ' and convalidated;'))
    Add-TestResult 'D14 all 5 constraints present and validated' ($n -eq 5) "constraints=$n"
    $n = [int](Get-ScalarSql "select count(*) from supabase_migrations.schema_migrations where version = '$h4Version';")
    Add-TestResult 'D14 history row recorded with the migration' ($n -eq 1) "history rows=$n"

    # ---- D16: only the expected catalog changes --------------------------------
    $catalogAfter = @((Invoke-ContainerSql $CatalogSql).Out -split "`r?`n" | Where-Object { $_ })
    $added   = @($catalogAfter | Where-Object { $catalogBefore -notcontains $_ })
    $removed = @($catalogBefore | Where-Object { $catalogAfter -notcontains $_ })
    $addedConstraints = @($added | Where-Object { $_ -like 'constraint|bookings|*' } | ForEach-Object { $_.Split('|')[2] } | Sort-Object)
    $addedIndexes     = @($added | Where-Object { $_ -like 'index|bookings|*' } | ForEach-Object { $_.Split('|')[2] } | Sort-Object)
    $expectedIdx      = @('bookings_no_overlap_big_studio', 'bookings_no_overlap_small_studio', 'bookings_no_overlap_two_bed')
    $other = @($added | Where-Object { $_ -notlike 'constraint|bookings|*' -and $_ -notlike 'index|bookings|*' })
    Add-TestResult 'D16 nothing removed or changed' ($removed.Count -eq 0) ("removed/changed=" + ($removed -join ' ; '))
    Add-TestResult 'D16 exactly the 5 constraints added' ((($addedConstraints -join ',') -eq ((@($H4Constraints | Sort-Object)) -join ','))) ("added=" + ($addedConstraints -join ','))
    Add-TestResult 'D16 exactly the 3 GiST indexes added' ((($addedIndexes -join ',') -eq ($expectedIdx -join ','))) ("added=" + ($addedIndexes -join ','))
    Add-TestResult 'D16 no other additions (policies, RLS, grants, columns, other tables)' ($other.Count -eq 0) ("other=" + ($other -join ' ; '))

    # ---- D1-D13, D17: SQL test file --------------------------------------------------
    # dblink must use the container's network address (password-checked), not loopback (trusted)
    $ip = (Invoke-Native 'docker' @('inspect', '-f', '{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}', $Container)).Out.Trim().Split(' ')[0]
    if (-not $ip) { throw 'Could not read the container network address' }
    $sqlText = [IO.File]::ReadAllText($TestSql)
    $r = Invoke-ContainerSql $sqlText @('-v', "pw=$($script:Secret)", '-v', "dbhost=$ip") -AllowFailure
    $lines = @($r.Out -split "`r?`n")
    $parsed = 0
    foreach ($line in $lines) {
        if ($line -match '^(PASS|FAIL)\|([^|]*)\|(.*)$') {
            Add-TestResult $Matches[2] ($Matches[1] -eq 'PASS') $Matches[3]
            $parsed++
        }
    }
    $summary = @($lines | Where-Object { $_ -match 'DBTEST SUMMARY' })
    Add-TestResult 'SQL test file completed' ($parsed -gt 0 -and $summary.Count -eq 1) (Format-Safe ($(if ($summary.Count) { $summary[0] } else { $r.Out })))

    # ---- D15: documented rollback -------------------------------------------------------
    $rowsBefore = [int](Get-ScalarSql 'select count(*) from public.bookings;')
    Invoke-ContainerSql ($rollback -join "`n") | Out-Null
    $n = [int](Get-ScalarSql $CountH4Sql)
    Add-TestResult 'D15 rollback removes all 5 constraints' ($n -eq 0) "constraints=$n"
    $n = [int](Get-ScalarSql $CountExtraIndexSql)
    Add-TestResult 'D15 rollback removes the 3 indexes' ($n -eq 0) "indexes=$n"
    $rowsAfter = [int](Get-ScalarSql 'select count(*) from public.bookings;')
    Add-TestResult 'D15 rollback changes no data' ($rowsBefore -eq $rowsAfter -and $rowsBefore -gt 0) "rows before=$rowsBefore after=$rowsAfter"

    $failed = @($Results | Where-Object { $_.Result -eq 'FAIL' }).Count
    if ($failed -eq 0) { $exitCode = 0 }
}
catch {
    Add-TestResult 'Runner' $false (Format-Safe "$($_.Exception.Message)")
}
finally {
    # ---- Clean-up: always remove this run's container and temporary files ------
    $c = Invoke-Native 'docker' @('ps', '-a', '--filter', "name=^$Container$", '--format', '{{.Names}}')
    if ($c.Out.Trim() -eq $Container) {
        $rm = Invoke-Native 'docker' @('rm', '-f', '-v', $Container)
        Write-Host $(if ($rm.Code -eq 0) { "Removed container $Container." } else { "WARNING: could not remove container ${Container}: $($rm.Out)" })
    }
    if (Test-Path $WorkDir) { Remove-Item $WorkDir -Recurse -Force }
    Remove-Item Env:\DO_NOT_TRACK -ErrorAction SilentlyContinue
}

$Results | Format-Table -AutoSize -Wrap | Out-String -Width 220 | Write-Host
$failedCount = @($Results | Where-Object { $_.Result -eq 'FAIL' }).Count
Write-Host ("DB TESTS: {0} passed, {1} failed, {2} total" -f ($Results.Count - $failedCount), $failedCount, $Results.Count)
if ($failedCount -gt 0) { $exitCode = 1 }
exit $exitCode
