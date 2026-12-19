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

## Redesign (19 Dec 2026): references and choices

What I take from Goonj's "Odha Do Zindagi" winter campaign page (studied; I copied no text, logo or photos):
1. Open with one strong emotional line about the cold. Theirs reframes the danger as the missing blanket rather than the weather, a calm framing instead of a pity appeal. Ours is written fresh: "Tonight the cold reaches every bed that has no blanket on it."
2. Impact numbers use Indian digit grouping (3,40,000). They keep theirs inline in bold body text; we make ours the hero, as large stat cards, using toLocaleString("en-IN").
3. Few, verb-first calls to action. Their page stacks about four near the top and then adds more. We keep three role cards plus one "See tonight live" link.
4. Their page grows dense with legal and bank blocks, so we keep our home page to a hero, a live strip, cards and the simulated-shelters note.
5. We use no photos of people and stay plain and respectful. We only show first names of volunteers in public.

What I take from shadcnblocks "dashboard6" (the page returned HTTP 429 on three attempts, so I worked from the brief's description of it rather than a visual study):
1. Stat cards: a large number, a small muted label, and a small icon.
2. Four cards in one row on desktop, 2x2 on mobile.
3. Segmented progress bars where each segment is a stage, in the order delivered, on the way, still needed.
4. Each bar has a text legend with the numbers and an aria-label, so meaning never relies on colour alone.
5. Rows: one per shelter, with the bar and a deadline countdown, plus a short feed of the latest claims.

Decisions:
- Totals add up all needs, not only blankets: Needed = sum of total, Claimed (on the way) = sum of pending, Delivered = sum of delivered, Still uncovered = sum of remaining. These always add up, because remaining + pending + delivered = total. The caption says "blankets and warm clothes, tonight".
- /tonight is frontend-only. It reads the public GET /needs, which already includes the claims, and shows first names only. There is no backend change, so no stack deploy is needed, only Amplify. Note: GET /needs already returns full volunteer names and volunteer ids to anyone, which predates this redesign. The UI hides them, but the API does not.
- Mukta is the one font, loaded with next/font. It covers Latin and Devanagari in one family, so the Hindi words keep rendering.
- There is now a single dark theme: navy page, off-white cards, amber primary. The focus outline is amber on navy and dark ink inside cards, so it stays at least 3:1 on both.
- Running the Playwright suite needs a build with NEXT_PUBLIC_API_URL=https://api.test.

## UI v2 (19 Dec 2026)

- Bugs fixed:
  - My runs showed the shelter name twice, because the seed names already contain "(simulated)" and the page appended it again;
  - one pluralize helper (frontend/lib/format.ts, plural()) now drives every "N item" text ("1 blanket");
  - need cards now use the item as the title with "N left of M" under it.
- Home showing 0 while /tonight showed 10 could not be reproduced against the live API: both pages gave the same totals, including after client navigation. Both pages now share one useNeeds() hook, and a test (totals-same.spec.ts) asserts identical totals.
- Theme: dark slate cards (slate-800, slate-700 border, an amber inner glow on hover) replace the cream ones. Amber stays the only button accent. The numbers and bar segments share colours: needed amber, on the way orange, delivered green, uncovered red. Every text colour is at least 4.5:1 on cards and on navy.
- Stat numbers count up with requestAnimationFrame and jump straight to the value under reduced motion. Screen readers get only the final number (an sr-only span; the animated digits are aria-hidden).
- Header: logo left, nav right (Tonight, Volunteer, Coordinator, Uncovered) with aria-current, and a "Live, updated Xs ago" dot fed by a module-level last-success timestamp in lib/poll.ts. The usePoll API is unchanged. The dot doesn't pulse under reduced motion and is not a live region, so screen readers aren't spammed.
- Footer on every page names the AWS services and keeps "Shelters in this demo are simulated." (one instance per page).
- The coordinator intake shows the AI work: the original message with its language tag, the draft cards badged "Read by Amazon Nova", and skeleton cards while Nova reads.
- /tonight marks lapsed claims "Reopened automatically" (Step Functions returns the quantity on lapse).
- The UI v2 screenshots in docs/media/ui-v2/ come from a mocked local run (frontend/media/ui-v2.spec.ts), not the live API. The live data reset that the live capture needs is blocked by auto mode, and mocked data gives a deterministic shot of every screen and state. Run it with: `NEXT_PUBLIC_API_URL=https://api.test npm run build` then `npx playwright test -c media/ui-v2.config.ts` from frontend/.
- Some existing tests were edited only where the requested design changed an assertion:
  - link lookups scoped to <main>, because of the duplicate nav names;
  - the home Tab limit raised from 6 to 12, for the header nav;
  - cream-card luminance flipped to dark;
  - "AI read this" changed to "Read by Amazon Nova";
  - "30 Blankets" changed to "Blankets".

## UI v3 (19 Dec 2026)

- The user supplied four mockups (home/tonight, coordinator, uncovered, volunteer). The UI was rebuilt to match them, without the Gemini logo.
- Data honesty: only real or derived data is shown. Left out of the mockups: addresses, distances, "Nearest me", caretaker names, phones, capacities, channel pills (SMS/WhatsApp), confidence percentages, "people kept warm", search and filter boxes with no backing data, and profile photos. Substituted: initials avatars; "High/Medium confidence" from Nova's draft flags; the counts derived from live needs and claims.
- "Urgent" means remaining > 0 and a deadline within the next 60 min, via one shared helper `isUrgent` in lib/tonight.ts. Otherwise a request shows "New".
- All clock times are formatted in Asia/Kolkata whatever the viewer's timezone, with Playwright tests run in America/New_York.
- Weather: GET /weather is a backend proxy to OpenWeather current weather for Delhi, with a 10-minute cache and a 3 s timeout. It returns 503 WEATHER_UNAVAILABLE on any error, and the UI then hides the temperature. The key is a NoEcho SAM parameter `WeatherApiKey`, kept locally in the gitignored `.secrets/weather-key.txt`, and it never reaches the browser.
- Map: OpenStreetMap raster tiles drawn as `<img>` with Web-Mercator pins, chosen over an OSM iframe embed because that embed re-fits its zoom and misplaced the pins. Pins use approximate area coordinates (lib/places.ts), captioned "Approximate locations of simulated shelters", with a linked "© OpenStreetMap contributors" attribution. There is no API key and no new dependency.
- The coordinator gained a three-column layout (shelters, Nova verification, context and metrics). The shelter select is kept as the accessible way to pick a shelter.
- Test edits were made only where the mockup changed visible structure: the "Original Message (Hinglish)" label, the three-column check, `article h3` on uncovered, and "Thank you, Bilal".

## Click speed (19 Dec 2026)

- Cause: the API is in Sydney and the users are in India. The server takes about 30 ms, but each request costs about 0.3 s warm and 0.8 s cold. Moving Region was rejected: it needs a full redeploy, with only about 4 USD of budget headroom.
- usePoll keeps the last result per key in a module cache and shows it on revisit. A generation guard stops an older poll overwriting a fresh claim.
- Claim, Delivered and Approve update lists from the POST response at once. Claims still never show success before the server answers.
- prefetch={false} on every next/link. The static export writes `__next.<page>/__PAGE__.txt` but Next requests `__next.<page>.__PAGE__.txt`, which 404s on Amplify too. A tap landing during that in-flight prefetch was silently dropped, which was also the cause of the flaky totals test. Remove it if Next or the export fixes the file naming.
- A preconnect to the API origin, .press active feedback (reduced-motion safe), aria-busy on async buttons, and a 400 ms count-up.
- Measured with a 300 ms mocked delay:
  - nav /tonight → /v: 864 → 198 ms;
  - back to /tonight: 866 → 80 ms;
  - Claim → list updated: 855 → 384 ms;
  - first visit to /uncovered: unchanged at about 870 ms, since no data is cached yet.

## Demo video (19 Dec 2026)

- No Remotion plugin was installed, so the video uses the Remotion npm package (4.0.550), installed only in video/. The capture is Playwright in video/capture/ (its own package).
- Playwright and Chrome screencast record at CSS-pixel size even with deviceScaleFactor 2 (verified with ffprobe), so the clips are 1440x900 and 390x844 at 1x. Zoom depth is capped by footage resolution (desktop about 1.5x), so zooms never upscale into blur. The 1440x900 viewport was kept, so the app looks as the user specified.
- Nova read "aaj raat 20 kambal chahiye, 8 baje tak" as 08:00, and after 8 PM the backend rolls a past time to the next day. Without app changes, beat 1 shows the coordinator correcting the deadline to 8 PM on camera before approving, captioned "Check it, correct it, approve it."
- In beat 2, the capture blocks the phones' GET /needs polls for the few seconds after the tap, so the loser's "All taken now" card stays on screen. The claim race itself is the real live conditional write.
- Capture safety: MOCK mode refuses non-localhost BASE_URL and aborts any execute-api request. A failed beat saves `<name>.FAILED.webm` and never overwrites a good clip.
- The user said they would review the final video themselves, so the later video-only changes skipped the reviewer subagent. The budget checks and the live-safety guard were kept.
- Spotted, not fixed (no app changes during video work): the SNS lapse email says "1 blankets" (no singular form).
