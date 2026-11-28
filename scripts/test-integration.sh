#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
task_cli="${HOMORA_SUPABASE_CLI:-supabase}"
task_dir="${HOMORA_LOCAL_SUPABASE_DIR:-$PWD/integration}"
command -v "$task_cli" >/dev/null || { echo 'Install the official Supabase CLI or set HOMORA_SUPABASE_CLI.'; exit 1; }
# This tracked config always names the disposable homora-local-integration project.
[[ -f "$task_dir/supabase/config.toml" ]] || { echo 'Local QA config not found.'; exit 1; }
rg -q '^project_id = "homora-local-integration"$' "$task_dir/supabase/config.toml" || { echo 'Refusing a non-QA Supabase project.'; exit 1; }
./node_modules/.bin/tsc --noEmit -p tsconfig.integration.json
task_start_log=$(mktemp /tmp/homora-local-start.XXXXXX)
if ! SUPABASE_INTERNAL_IMAGE_REGISTRY="${HOMORA_TEST_IMAGE_REGISTRY:-docker.io}" "$task_cli" start --workdir "$task_dir" --exclude realtime,imgproxy,studio,postgres-meta,edge-runtime,logflare,vector,supavisor >"$task_start_log" 2>&1; then
 echo "Local Supabase startup failed. Diagnostic log: $task_start_log (may contain local QA keys; do not publish)."
 exit 1
fi
rm -f "$task_start_log"
HOMORA_SUPABASE_CLI="$task_cli" HOMORA_LOCAL_SUPABASE_DIR="$task_dir" node integration/run.mjs
