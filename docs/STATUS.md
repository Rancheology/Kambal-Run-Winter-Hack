# Status

Updated: 2026-12-19 09:45 IST

## Milestone
M5 is live on Amplify. M3 intake fixes and the M6 summary screen are in review. M7 is next.

## AWS
- Account: 828017661442 (personal). The first account, 372200442227, was blocked by an Organization SCP and unactivated services. A `kambal-run` budget was created there; the user should delete it.
- Region: ap-southeast-2.
- Starting month-to-date cost: 0.00 USD (Cost Explorer, 06:00 IST). Now still about 0.00 USD (0 INR at 92.7 INR/USD).
- Budget `kambal-run`: 100 USD monthly, excluding credits. Alerts at 50, 80 and 100 percent go to the alert email, which is stored only in `.secrets/`.

## Live
- App: https://main.d1cdsx4i5fok61.amplifyapp.com (Amplify app d1cdsx4i5fok61).
- API: https://kbywwelx66.execute-api.ap-southeast-2.amazonaws.com (stack `kambal-run`). CORS is locked to the Amplify origin and localhost:3000.
- Coordinator passcode: `.secrets/coordinator-passcode.txt`.

Verified live:
- Smoke test 10/10 PASS, including the CORS preflight.
- Race: 20 claims of 5 on 30. Won 6, refused 14, invariant held.
- Lapse: reopened after 120 s and published to the alerts topic.
- Delivered: 200.
- Bedrock Nova Lite works in-Region.
- Intake eval round 1: 8/8, run twice. Round 2 eval is pending.

## Done on main
- M0 to M2 backend.
- M3 volunteer and coordinator screens.
- M4 uncovered.
- M6 night summary backend and the on-the-way email.
- CORS fix and race test thread fix.
- 144 backend tests. Playwright and axe suites are green on the mocked API.

## In progress
- Intake round 2: review and real eval (worktree agent-a5dffae59c83e0f22).
- C4 summary screen tests (worktree agent-ab0344a366dfb62fd).

## Next
1. Merge the two worktree branches above.
2. Fix `scripts/deploy_frontend.sh` for Windows, then redeploy.
3. Run Playwright on the live URL.
4. Capture media: screenshots at 390 px and webm clips.
5. Fill the README, WRITEUP and VIDEO placeholders.
6. Run `/ponytail-review` per milestone.
7. Write HANDOFF.md.

## Problems
- `scripts/deploy_frontend.sh` fails on Windows. CR characters in the aws output break the upload URL, and the temp path does not match. The frontend was deployed by hand.
- An old-address SNS subscription is still pending on the alerts topic. It receives nothing and expires after 3 days.
- The GitHub repo is not created because `gh` is not installed.
- Windows static builds put the RSC payload where the client returns 404, so soft navigations fall back to full loads. The volunteer page uses the History API to avoid this.
