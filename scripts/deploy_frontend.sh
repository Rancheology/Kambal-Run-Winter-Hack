#!/usr/bin/env bash
# Build the static frontend and deploy it to the Amplify app "kambal-run" (branch main). Region: AWS_REGION or CLI default.
set -euo pipefail
cd "$(dirname "$0")/.."
PY=python; command -v python >/dev/null || PY=python3

app_id=$(aws amplify list-apps --query "apps[?name=='kambal-run'].appId | [0]" --output text)
[ -n "$app_id" ] && [ "$app_id" != None ] || { echo "Amplify app kambal-run not found" >&2; exit 1; }
domain=$(aws amplify get-app --app-id "$app_id" --query app.defaultDomain --output text)
api=$(aws cloudformation describe-stacks --stack-name kambal-run \
  --query "Stacks[0].Outputs[?OutputKey=='ApiUrl'].OutputValue | [0]" --output text)

[ -n "$api" ] && [ "$api" != None ] || { echo "ApiUrl output missing from stack kambal-run" >&2; exit 1; }

(cd frontend && NEXT_PUBLIC_API_URL="$api" npm run build)

zip=$(mktemp -u).zip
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
curl -sf -X PUT -H 'Content-Type: application/zip' --data-binary "@$zip" "$upload"
rm -f "$zip"
aws amplify start-deployment --app-id "$app_id" --branch-name main --job-id "$job" >/dev/null

for _ in $(seq 60); do
  st=$(aws amplify get-job --app-id "$app_id" --branch-name main --job-id "$job" --query job.summary.status --output text)
  echo "status: $st"
  case "$st" in SUCCEED) break ;; FAILED|CANCELLED) exit 1 ;; esac
  sleep 5
done
[ "${st:-}" = SUCCEED ] || { echo "timed out waiting for deployment" >&2; exit 1; }
echo "https://main.$domain"
