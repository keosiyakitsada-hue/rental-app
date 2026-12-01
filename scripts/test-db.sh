#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Disposable Docker database only. No remote URLs or real user records are used.
container="homora-test-${RANDOM}-$$"
trap 'docker rm -f "$container" >/dev/null 2>&1 || true' EXIT
docker run --rm -d --name "$container" -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine >/dev/null
for attempt in {1..40}; do
 if docker exec "$container" pg_isready -U postgres >/dev/null 2>&1; then break; fi
 sleep 1
done
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < supabase/tests/baseline.sql
# Bare Postgres has no Storage service. Provide only the bucket configuration
# relation needed by migrations; real upload behavior belongs to integration QA.
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 <<'SQL'
create schema if not exists storage;
create table if not exists storage.buckets (
 id text primary key,
 public boolean not null default false,
 file_size_limit bigint,
 allowed_mime_types text[]
);
SQL
for migration in supabase/migrations/*.sql; do
 docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < "$migration"
 if [[ "$migration" == *homora_security_and_operations.sql || "$migration" == *homora_subscription_scope.sql ]]; then
  docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < supabase/tests/legacy-compatibility.sql
 fi
done
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < supabase/release/20261128113433_homora_atomic_billing_cutover.sql
# Commit synthetic fixtures inside this disposable container for concurrency checks.
sed '$s/rollback;/commit;/' supabase/tests/acceptance.sql | docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < supabase/tests/concurrency.sql
log_dir=$(mktemp -d /tmp/homora-concurrency.XXXXXX)
run_payment() {
 local invoice="$1" request="$2" amount="$3"
 docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 <<SQL
begin;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
select public.record_payment('10000000-0000-4000-8000-000000000001','$invoice',$amount,'cash','concurrency','$request');
select pg_sleep(0.3);
commit;
SQL
}
run_payment '60000000-0000-4000-8000-000000000001' '70000000-0000-4000-8000-000000000001' 70 >"$log_dir/a" 2>&1 &
first_pid=$!
run_payment '60000000-0000-4000-8000-000000000001' '70000000-0000-4000-8000-000000000002' 70 >"$log_dir/b" 2>&1 &
second_pid=$!
first_status=0; second_status=0
wait "$first_pid" || first_status=$?
wait "$second_pid" || second_status=$?
if [[ "$first_status" == 0 && "$second_status" == 0 ]] || [[ "$first_status" != 0 && "$second_status" != 0 ]]; then
 cat "$log_dir/a" "$log_dir/b"
 exit 1
fi
rg -q 'amount exceeds balance' "$log_dir/a" "$log_dir/b"
[[ "$(docker exec "$container" psql -U postgres -Atc "select sum(amount_lak) from public.payments where invoice_id='60000000-0000-4000-8000-000000000001'")" == 70 ]]
echo 'PASS: concurrent payments cannot overpay'
run_payment '60000000-0000-4000-8000-000000000002' '70000000-0000-4000-8000-000000000003' 100 >"$log_dir/c" 2>&1 &
first_pid=$!
run_payment '60000000-0000-4000-8000-000000000002' '70000000-0000-4000-8000-000000000003' 100 >"$log_dir/d" 2>&1 &
second_pid=$!
wait "$first_pid"; wait "$second_pid"
[[ "$(docker exec "$container" psql -U postgres -Atc "select count(*) from public.payments where invoice_id='60000000-0000-4000-8000-000000000002'")" == 1 ]]
echo 'PASS: concurrent identical retries create one receipt'
rm -r "$log_dir"
