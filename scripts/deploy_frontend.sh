#!/usr/bin/env bash
# Build the static frontend and deploy it to the Amplify app "kambal-run" (branch main). Region: AWS_REGION or CLI default.
set -euo pipefail
cd "$(dirname "$0")/.."
PY=python; command -v python >/dev/null || PY=python3
# Windows aws CLI ends lines with CR; strip it from every output.
aws() { command aws "$@" | tr -d '\r'; }

app_id=$(aws amplify list-apps --query "apps[?name=='kambal-run'].appId | [0]" --output text)
[ -n "$app_id" ] && [ "$app_id" != None ] || { echo "Amplify app kambal-run not found" >&2; exit 1; }
domain=$(aws amplify get-app --app-id "$app_id" --query app.defaultDomain --output text)
api=$(aws cloudformation describe-stacks --stack-name kambal-run \
  --query "Stacks[0].Outputs[?OutputKey=='ApiUrl'].OutputValue | [0]" --output text)

[ -n "$api" ] && [ "$api" != None ] || { echo "ApiUrl output missing from stack kambal-run" >&2; exit 1; }

(cd frontend && NEXT_PUBLIC_API_URL="$api" npm run build)

# Relative path inside the repo (*.zip is gitignored): python and curl agree on it on Windows too.
zip=frontend/deploy.zip pending=
trap 'rm -f "$zip"; [ -z "$pending" ] || aws amplify stop-job --app-id "$app_id" --branch-name main --job-id "$pending" >/dev/null 2>&1 || true' EXIT
$PY - "$zip" <<'PY'
import os, sys, zipfile
with zipfile.ZipFile(sys.argv[1], "w", zipfile.ZIP_DEFLATED) as z:
    for root, _, files in os.walk("frontend/out"):
        for f in files:
            p = os.path.join(root, f)
            z.write(p, os.path.relpath(p, "frontend/out"))
PY

read -r job upload < <(aws amplify create-deployment --app-id "$app_id" --branch-name main \
  --query '[jobId,zipUploadUrl]' --output text)
pending=$job
curl -sf -X PUT -H 'Content-Type: application/zip' --data-binary "@$zip" "$upload"
aws amplify start-deployment --app-id "$app_id" --branch-name main --job-id "$job" >/dev/null
pending=  # started: no longer pending

for _ in $(seq 60); do
  st=$(aws amplify get-job --app-id "$app_id" --branch-name main --job-id "$job" --query job.summary.status --output text)
  echo "status: $st"
  case "$st" in SUCCEED) break ;; FAILED|CANCELLED) exit 1 ;; esac
  sleep 5
done
[ "${st:-}" = SUCCEED ] || { echo "timed out waiting for deployment" >&2; exit 1; }
echo "https://main.$domain"
