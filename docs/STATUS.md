# Status

Updated: 2026-12-19 05:25 IST

## Milestone
M1 to M4 code built locally and tested with moto and mocked-API Playwright; waiting on AWS credentials to deploy (M2 gate, M3 eval, M5).

## Done (committed on main)
- M0: repo, .gitignore, API contract (docs/API.md), decisions log.
- M1: shared modules and Api Lambda (all routes), the spec's three conditional updates, 78 backend tests incl. a deterministic 20-thread local race (6 won, 14 refused, invariant).
- M2: ClaimStart and Lapse Lambdas; SAM template (table, GSI, HttpApi, STANDARD ClaimWindow, SNS alerts, 7-day logs, least-privilege IAM); state machine ASL; agent layer locked for Linux (uv, PIP_NO_DEPS=1).
- M3: Intake Lambda (Strands 1.70 on Bedrock Nova Lite, structured output, retry, 422 manual fallback), 8-case eval runner (tests/eval/run_eval.py, needs AWS).
- Frontend scaffold: Next.js 16 static export, tokens (contrast-checked; added --border-strong), components, libs, Playwright + axe harness.
- Scripts: seed, reset (kambal-run only), race.py (deployed proof), smoke.sh, deploy_frontend.sh.

## In progress
- Full `sam build` integration (locked src requirements, Lapse GetItem).
- Volunteer page /v (built, reviewed, fix applied; tests running).
- Coordinator /coordinator and /uncovered pages (built; tests running).

## Next
- As soon as `aws login` works: AWS operator records account, starting cost, creates the kambal-run budget (100 USD, alerts 50/80/100%), Bedrock converse check, generates the coordinator passcode into .secrets/, sam deploy, seed, smoke, deployed race, 60 s lapse check, intake eval, Amplify deploy.

## AWS
- Account: pending (credentials expired)
- Region: ap-southeast-2
- Starting month-to-date cost: pending
- Cost since start: 0.00 USD (0 INR); nothing deployed

## Problems
- AWS credentials expired since 04:57 IST: the user must run `aws login` in a terminal. Until then nothing is deployed. Retried at 05:06, 05:11, 05:18.
