# Status

As of 2026-12-20: submitted. The user uploaded the demo video (unlisted) and submitted the form; the repo is public. Nothing left to build; keep the app live until judging ends, then tear down (docs/HANDOFF.md, section 5).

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

After judging, delete the budget in the first AWS account, and tear down the stack, the Amplify app and the budget per `docs/HANDOFF.md`, section 5.

## Problems

None open. Known limits: `docs/HANDOFF.md`, section 4.

## UI v3 (19 Dec 2026)

- All pages were rebuilt to the user's four mockups, without the Gemini logo:
  - the new header (pill nav, LIVE badge, Delhi temperature, volunteer chip);
  - home and `/tonight` share one live dashboard (warmth meter, stat cards with sparklines, shelter board with filters, activity feed);
  - the coordinator is three columns (shelters, Nova verification, context and metrics);
  - the volunteer and uncovered pages have a live OpenStreetMap map of simulated shelters.
- The backend added `GET /weather`, an OpenWeather proxy for Delhi with a 10-minute cache, returning 503 when unavailable. The key is the NoEcho parameter `WeatherApiKey`, stored in the gitignored `.secrets/weather-key.txt`. The key is now active: the live `/weather` returned 200 (17 °C, haze).
- Tests on main: tsc and lint clean, build OK, Playwright 352 passed, 29 skipped, 0 failed. Backend: 167 passed.
- Deployed: Amplify job 11 SUCCEED. All five pages return 200 live. `smoke.sh` passed 11 of 11.
- Screenshots of 14 screens at 360 and 1440 (28 PNGs, mocked data) are in `docs/media/ui-v3/`.
- Cost: the `kambal-run` budget (excluding credits) is at 96.07 USD of 100. The 50% and 80% alerts are in ALARM; 100% is OK. Credit-adjusted month-to-date ≈ 0 USD (0 INR). Roughly 4 USD of headroom before the hard limit stops paid AWS work.
- Still open: the live webm clips in `docs/media/` show older designs, and re-recording them needs the live data reset, which auto mode blocks.

## Click speed (19 Dec 2026)

- Fix: per-key poll cache, optimistic list updates from POST responses, prefetch off, preconnect, press feedback and count-up, so repeat navigation is much faster (see docs/decisions.md).
- Tests on main: 358 passed, 29 skipped, 0 failed.
- Deployed as Amplify job 12 SUCCEED. All 5 pages return 200. Smoke 11 PASS, 0 FAIL.
- Budget: 96.07 of 100 USD excluding credits. The 50% and 80% alerts are in ALARM; 100% is OK.

## Demo video (19 Dec 2026)

- Draft: video/out/kambal-run-draft.mp4, 2:45, 1920x1080, 30 fps, no audio (gitignored, local only). The preview is at video/out/preview.mp4.
- Voiceover script: video/VOICEOVER.md, 204 words, with steps for console shot 1 (Step Functions) and console shot 2 (DynamoDB).
- Live clips are in video/clips/ (gitignored), recorded live on 19 Dec.
- Demo data was reset at the end. The seeded deadlines are this evening's, so run scripts/reset.py again before any further live recording.
- Budget: 96.07 of 100 USD excluding credits. The 50% and 80% alerts are in ALARM; 100% is OK.
- Done: the final video with voice-over and music is video/out/kambal-run-final.mp4 (see Submitted).

## Submitted (20 Dec 2026)

- The user submitted the AWS Winter Hacks form and uploaded the demo video as an unlisted video.
- Public repo: https://github.com/Rancheology/Kambal-Run-Winter-Hack, with main pushed (last commit 81d2daf, which removed the README TODO).
- Final video: video/out/kambal-run-final.mp4, 2:45, 1920x1080, with the user's voice-over synced to the on-screen text plus background music, at -14.1 LUFS. Local and gitignored.
- Built by video/sync/ (transcribe.py with local faster-whisper, sync_vo.py, final_mix.py). The architecture node timing in video/src/Arch.tsx is matched to the narration.
- The console shot slots show the user's Step Functions and DynamoDB console screenshots.
- Spending ceiling raised to 140 USD by the user. The AWS `kambal-run` budget is still set to 100 USD; spend shows 96.07 USD excluding credits.
- Live demo data is deliberately left as it is (needs past their deadlines, to show the past-deadline and uncovered states). Do not reset it.
- The app stays live until judging ends.
