# Status

As of 2026-12-19 10:20 IST.

## Milestones

- M0 to M7: all done.

## Live

- App: https://main.d1cdsx4i5fok61.amplifyapp.com
  - Volunteer `/v/`, coordinator `/coordinator/`, uncovered `/uncovered/`
- API: https://kbywwelx66.execute-api.ap-southeast-2.amazonaws.com
- Region: ap-southeast-2. Stack: `kambal-run`. Amplify app: `kambal-run` (d1cdsx4i5fok61).

## Tests

- Backend: 154 pass (pytest and moto), including a 20-thread race test.
- Frontend: 156 Playwright tests pass on a mocked API, with axe checks.
- Live: smoke 10/10; race 6 won, 14 refused; lapse reopened and emailed; media capture 6/6.
- Intake eval on Nova Lite: 8/8 in two runs.

## Cost

About 0.00 USD (0 INR). Budget `kambal-run`: 100 USD monthly.

## Remaining (yours)

See `docs/HANDOFF.md`, section 3: delete the budget in the first AWS account, fill the README TODO, record the video, push a public repo, submit by 20 Dec 2026, 9 PM IST.

## Problems

None open. Known limits: `docs/HANDOFF.md`, section 4.
