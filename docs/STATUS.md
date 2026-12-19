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

- Cost Explorer month-to-date (1–19 Dec 2026, UnblendedCost, credit-adjusted): about 0.00 USD.
- Budget `kambal-run` (100 USD monthly, excluding credits), checked 19 Dec 2026: actual 96.07 USD (about 8,906 INR at 92.7 INR per USD), forecast 95.99 USD. The 50% and 80% alerts are in ALARM (fired); the 100% alert has not fired.
- The earlier "about 0 USD" figure came from the credit-adjusted Cost Explorer number. Before credits, spend this month in this account is about 96 USD. Which services make up that 96 USD, and whether any of it predates this project in this account, has not been checked.
- Per the hard limit, all AWS work that could add cost is stopped until the user decides.
- Checked again before the deploy and the capture: budget actual 96.07 USD; the 100% alert has not fired.

## Redesign (19 Dec 2026)

- Done and committed on main: the navy theme, a new home page with live totals, a new public `/tonight` page, and the restyled `/v`, `/coordinator` and `/uncovered` pages. 277 Playwright tests pass at 360 px, 390 px and desktop, with axe checks, against a mocked API.
- Deployed to Amplify (job 9, SUCCEED) after the user approved it despite the budget alert. All five pages return 200, the bundle points at the real API, and smoke.sh passes 10/10. The live site shows the new design.
- Pending: fresh docs/media screenshots and clips. The live capture needs a data reset (scripts/reset.py), which auto mode blocked; it needs the user's approval. The screenshots in docs/media still show the old design.
- docs/VIDEO.md updated for /tonight.

## UI v2 (19 Dec 2026)

- Done and committed on main: the bug fixes (shelter name once, plurals, item-first need cards, shared totals), the dark slate cards with coloured numbers and count-up, the header nav with the live dot, the AWS footer, the two-column hero with blanket and moon art, desktop grids, red countdowns under 1 hour, animated bars, toasts on claim and delivered, empty states, the intake showing Nova's work, and "Reopened automatically" on /tonight.
- Tests: 346 Playwright tests pass (mobile-360, mobile-390, desktop, plus 1440 px checks), 0 failed, with axe checks. One check (identical totals on home and /tonight at 360 px) failed once on a cold first run and passed on every rerun since.
- Screenshots: 26 PNGs (13 screens × 360 and 1440 px) in docs/media/ui-v2/, from mocked data.
- Deploy: live on Amplify (job 10, SUCCEED, commit 759ea78). All five pages return 200, the home page shows the AWS footer, the bundle points at the real API, and smoke.sh passes 10/10. Budget at deploy: 96.07 USD (excluding credits); the 100% alert has not fired.
- Still pending: re-recording the live clips in docs/media (they show the first design), which needs the data reset that auto mode blocks.

## Remaining (yours)

See `docs/HANDOFF.md`, section 3: delete the budget in the first AWS account, fill the README TODO, record the video, push a public repo, submit by 20 Dec 2026, 9 PM IST.

## Problems

None open. Known limits: `docs/HANDOFF.md`, section 4.
