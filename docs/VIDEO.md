# Video plan (under 3:00)

Raw clips are in `docs/media/` (see "Raw clips and capture" at the end). Shelters are shown as "(simulated)". App URL: https://main.d1cdsx4i5fok61.amplifyapp.com. API URL: https://kbywwelx66.execute-api.ap-southeast-2.amazonaws.com.

UI v3 note: the screens now match the user's mockups. The coordinator intake shot shows three columns, with the message in the middle and Nova's draft cards and confidence below it. The volunteer and uncovered pages show a live map of simulated shelters. The home page is now the live dashboard, the same as `/tonight`. The current screenshots are in `docs/media/ui-v3/` at 360 and 1440.

UI v2 (dark theme) screenshots of every screen at 360 px and 1440 px are in `docs/media/ui-v2/` (mocked data). The older clips in `docs/media/` show the previous design; re-record live takes for the video.

## Before each take

1. From the repo root, reset the data:

   ```bash
   AWS_REGION=ap-southeast-2 KR_ALERT_EMAIL="$(cat .secrets/alert-email.txt)" backend/.venv/Scripts/python scripts/reset.py
   ```

   This re-seeds the four shelters. Shelter A is left empty for the live intake.
2. Read the coordinator passcode from `.secrets/coordinator-passcode.txt`. Type it off-screen. Never show it or paste it in the video.
3. Browser at 1080p. Two windows at 390 px wide (device mode). Clear local storage in the volunteer windows.
4. Confirm the SNS subscription is confirmed so the lapse email arrives. Have the inbox open.

## Shots

| Time | On screen | Words (your own voice) |
| --- | --- | --- |
| 0:00-0:15 | Hinglish message typed into the intake box | "At 9 PM a shelter caretaker in Delhi sends this. 30 blankets and 10 children's jackets by 11." |
| 0:15-0:40 | Read request; draft cards; you fix one field; Approve | "An agent on Amazon Bedrock reads Hindi and Hinglish. It only drafts. Nothing goes live until the coordinator approves." |
| 0:40-1:10 | Two phones side by side: both claim; one wins, one sees "Only 10 left now" | "Volunteers take part of a request. Two people tap at once, and DynamoDB lets exactly one have it." |
| 1:10-1:35 | A claim's timer runs out; it reopens; the email arrives | "If nobody shows up, Step Functions puts the blankets back on the board and tells the coordinator." |
| 1:35-1:50 | Volunteer taps Delivered; progress bar turns green | "When they deliver, it counts once." |
| 1:50-2:10 | Uncovered tonight screen, then the public `/tonight` overview | "The coordinator sees which shelters are still short and how long they have. Anyone can watch tonight live, and volunteers show by first name only." |
| 2:10-2:35 | Architecture diagram; `race.py` output | "All serverless on AWS. 20 claims at once: 6 won, 14 refused, zero double counts." |
| 2:35-2:55 | Night summary (if built), then the honest line | "The shelters here are simulated. Next, I want to try this with a real coordinator." |

The race numbers in the last rows must match your deployed `race.py` output. Check them before you record.

## Setup for each shot

### 0:00-0:40 Intake and approve

- URL: `https://main.d1cdsx4i5fok61.amplifyapp.com/coordinator/?view=intake`. Enter the passcode, then Continue.
- Seed state: just reset. Shelter A has no needs.
- Pick "Shelter A (simulated)".
- Paste exactly: `30 kambal aur 10 bachon ke jacket chahiye, 11 baje tak`
- Click Read request. Draft cards appear. Change one field, for example the quantity. Click Approve. The page jumps to the board.
- Result: Shelter A has a 30-blanket need and a 10-jacket need, nothing claimed.
- The intake is now three columns on desktop: shelters on the left, the original message with its language tag (e.g. Hinglish) in the middle, and Nova's draft cards with a "Read by Amazon Nova" badge and confidence below the message. Skeleton cards show while Nova reads. Point at the badge when you say "An agent on Amazon Bedrock reads Hindi and Hinglish".

### 0:40-1:10 Two-phone claim race

- Seed state: the 30-blanket need from the intake shot, nothing claimed yet.
- Open `https://main.d1cdsx4i5fok61.amplifyapp.com/v/?view=needs` in two windows at 390 px (device mode).
- In each window, join with a different name: "Aman" in one, "Fatima" in the other.
- In each window, pick the Shelter A Blankets need (30 left) and set the Blankets stepper to 20.
- Tap Claim in both windows at the same moment.
- Expected: one window shows the thank-you. The other shows "Only 10 left now" with the stepper reset.
- If the timing misses, reset and retake until you get the shot you want.
- Tip: record each window separately and cut them together if the timing is hard.

### 1:10-1:35 Lapse and reopen

- Seed state: a fresh reset, with the 30-blanket need unclaimed.
- In a volunteer window (`https://main.d1cdsx4i5fok61.amplifyapp.com/v/?view=needs`), claim 5 on a need and do not tap Delivered.
- Demo mode window is 120 seconds. Wait 2 minutes. Show the coordinator board at `https://main.d1cdsx4i5fok61.amplifyapp.com/coordinator/?view=board` while it counts down.
- The claim turns "Lapsed" and the quantity returns to the need. Cut to the inbox for the "Kambal Run: claim lapsed" email.
- Trim the 120 seconds of waiting when you edit.
- On `/tonight/` the lapsed claim shows "Reopened automatically" under its status, which is a good close-up.

### 1:35-1:50 Delivered

- Seed state: nothing claimed on the need, or a fresh reset.
- In a volunteer window, claim a quantity, open `https://main.d1cdsx4i5fok61.amplifyapp.com/v/?view=mine`, tap Delivered before 120 s. Show the green check, then the coordinator board's progress bar.

### 1:50-2:10 Uncovered tonight

- Seed state: after the claims above, so some needs are partly covered.
- URL: `https://main.d1cdsx4i5fok61.amplifyapp.com/uncovered/`.
- Then open `https://main.d1cdsx4i5fok61.amplifyapp.com/tonight/` (no passcode). It shows four totals (needed, claimed, delivered, still uncovered) in Indian digit grouping, one row per shelter with a segmented bar (delivered, on the way, still needed) and a countdown, and a feed of the latest claims. It refreshes every 5 seconds. A desktop-width window shows it best.
- Seed state: after the claims above, so the bars and feed have data.

### 2:10-2:35 Architecture and race proof

- Seed state: a fresh reset, so the race starts from 30 left.
- Show `docs/architecture.png`.
- Run in a terminal (`AWS_REGION` must be set):

  ```bash
  backend/.venv/Scripts/python scripts/race.py --api https://kbywwelx66.execute-api.ap-southeast-2.amazonaws.com
  ```

  Expect: won 6, refused 14, invariant held: yes. This needs `AWS_REGION` set.

### 2:35-2:55 Summary and honest line

- Show the night summary only if it was built. Then say the shelters are simulated.

The footer on every page lists the AWS services; a slow pan over it works as a closing shot.

## Raw clips and capture

`docs/media/` holds the raw screenshots and clips:

- Screenshots: `home.png`, `v-join.png`, `v-needs.png`, `v-mine.png`, `c-passcode.png`, `c-intake-drafts.png`, `c-board.png`, `c-summary.png`, `uncovered.png`, `tonight.png` and `tonight-desktop.png` (1280 px wide).
- Clips: `01-intake-approve.webm`, `02a-phone-a.webm`, `02b-phone-b.webm`, `03-lapse-reopen.webm`, `04-delivered.webm`, `05-uncovered.webm`.

To capture them again, reset the data first, then run from `frontend/`:

```bash
BASE_URL=https://main.d1cdsx4i5fok61.amplifyapp.com KR_KEY="$(cat ../.secrets/coordinator-passcode.txt)" OUT=../docs/media npx playwright test -c media/playwright.config.ts
```

The capture takes `home.png`, `tonight.png`, `tonight-desktop.png` and `c-summary.png` after the demo claims, so they show real numbers.

After capturing, run the reset command again so the demo starts clean.

## Recording tips

- 1080p. Phone screens via browser device mode (390 px) or two real phones.
- Captions on; judges often watch muted.
- No faces of strangers, no shelter residents.
- Run the reset command before every take.
