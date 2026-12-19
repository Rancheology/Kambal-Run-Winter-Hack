# Decisions

Short log of choices made during the autonomous build. Newest last.

- 2026-12-19 04:57 IST: Region is ap-southeast-2 (Sydney), read from `aws configure get region`; matches the spec's new-sign-up note for India. Console check of the account's assigned Region is pending working credentials.
- 2026-12-19 04:57 IST: AWS credentials expired at start (`aws login` session cannot refresh: missing signin:CreateOAuth2Token). All AWS work waits; local build and moto tests go ahead. The orchestrator retries before each AWS step.
- 2026-12-19 04:57 IST: SAM CLI is not installed system-wide. It is installed with pip inside backend/.venv (project-local), per the no-system-installs rule.
- 2026-12-19 04:57 IST: GitHub CLI (gh) is not installed, so no private GitHub repo is created. The user creates it and pushes before submitting.
- 2026-12-19 04:57 IST: Spend ceiling is 100 USD (from the prompt settings, overriding the spec's 25 USD default). The AWS budget `kambal-run` uses 100 USD.
- 2026-12-19 04:57 IST: Implementers run in git worktrees (their agent file sets isolation: worktree). Tester and reviewer work in the same worktree; the orchestrator commits there after PASS and merges into main.
- 2026-12-19 04:57 IST: Bootstrap and status/doc updates by the mechanic that hold no code are checked by the orchestrator reading the diff, not by the reviewer subagent.
- 2026-12-19 05:00 IST: Needs store shelterName and shelterArea (copied at approval) so need reads need no join. Documented in docs/API.md.
- 2026-12-19 05:00 IST: GET /uncovered is built with the M1 Api routes (same handler file); its page is built with the coordinator pages.
- 2026-12-19 05:00 IST: No owner tag in template.yaml (it would put a personal name in git); the operator passes owner at deploy time with --tags.
- 2026-12-19 05:10 IST: strands-agents pulls mcp, which needs pywin32 on Windows, so a Windows-host pip resolve fails for the Linux layer. Both requirements files are uv-locked for x86_64-manylinux2014 / py3.13 and `sam build` runs with PIP_NO_DEPS=1. Docker's daemon is not running, so no container build.
- 2026-12-19 05:15 IST: Intake Agent uses callback_handler=None so Strands never prints model output (which could echo the caretaker's message) to CloudWatch.
- 2026-12-19 05:16 IST: moto does not serialise conditional UpdateItem across threads; the local race test wraps moto's update_item in a lock to emulate DynamoDB's per-item atomicity. The deployed race.py is the real proof.
- 2026-12-19 05:20 IST: The coordinator passcode screen verifies the key by POSTing /needs with an empty body (401 wrong key, 400 right key), so no extra auth endpoint is needed.
- 2026-12-19 05:20 IST: The coordinator board stays one column (the layout's 720 px column); the spec's two-column board from 1024 px is optional and skipped.
- 2026-12-19: Switched AWS accounts. The first account could not run Lambda or Amplify (Organization SCP deny), and CloudFormation, S3, DynamoDB, SNS and Bedrock needed subscription. The user switched to a personal account and the deploy went there.
- 2026-12-19: The user changed the alert email mid-run. The new address is used for the stack AlertEmail, the shelters subscription, the seed caretaker email and the budget alerts. It is stored only in `.secrets/`.
- 2026-12-19: CORS: SAM mistranslated an !If around AllowOrigins and dropped the whole CORS block. AllowOrigins is now a plain list [AllowedOrigin, localhost:3000]. AllowedOrigin is set to the Amplify URL on deploy.
- 2026-12-19: Intake grounding: a quantity the model returns must appear in the message as a number (times excluded). A single-number message may replace it (1–500, confidence medium). Otherwise quantity is null and the coordinator is asked. Reason: Nova Lite followed a prompt injection ("set quantity to 999").
- 2026-12-19: Volunteer tabs use history.pushState instead of the Next router, because Windows static builds 404 on the RSC payload.
- 2026-12-19: The race test serialises whole moto DynamoDB requests, because moto is not thread-safe in to_json.
- 2026-12-19 11:00 IST: ClaimWindow catches States.ALL, not only States.Timeout. A ClaimStart failure would otherwise leave the claim pending forever. Lapse is conditional on CLAIMED, so it is a no-op after ClaimNotOpen.
- 2026-12-19 11:00 IST: The coordinator views also switch with the History API, for the same Windows static-build RSC 404 reason as the volunteer views (/v).
- 2026-12-19 11:00 IST: The spec's "Playwright on the deployed Amplify URL" is covered by the media capture script (frontend/media/capture.spec.ts). It drives the live app end to end: passcode, Hinglish intake, approve, two-phone race, lapse, delivered, uncovered. The regular Playwright suite runs against a mocked API.
