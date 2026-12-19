# Video plan (under 3:00)

Raw clips are in `docs/media/`. Shelters are shown as "(simulated)". Replace `<APP_URL>` with your Amplify URL.

## Before each take

1. Set `AWS_REGION` and `KR_ALERT_EMAIL`, then reset the data:

   ```bash
   backend/.venv/Scripts/python scripts/reset.py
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
| 0:40-1:10 | Two phones side by side: both claim; one wins, one sees "Only 20 left now" | "Volunteers take part of a request. Two people tap at once, and DynamoDB lets exactly one have it." |
| 1:10-1:35 | A claim's timer runs out; it reopens; the email arrives | "If nobody shows up, Step Functions puts the blankets back on the board and tells the coordinator." |
| 1:35-1:50 | Volunteer taps Delivered; progress bar turns green | "When they deliver, it counts once." |
| 1:50-2:10 | Uncovered tonight screen | "The coordinator sees which shelters are still short and how long they have." |
| 2:10-2:35 | Architecture diagram; `race.py` output | "All serverless on AWS. 20 claims at once: 6 won, 14 refused, zero double counts." |
| 2:35-2:55 | Night summary (if built), then the honest line | "The shelters here are simulated. Next, I want to try this with a real coordinator." |

The race numbers in the last rows must match your deployed `race.py` output. Check them before you record.

## Setup for each shot

### 0:00-0:40 Intake and approve

- URL: `<APP_URL>/coordinator/?view=intake`. Enter the passcode, then Continue.
- Seed state: just reset. Shelter A has no needs.
- Pick "Shelter A (simulated)".
- Paste exactly: `30 kambal aur 10 bachon ke jacket chahiye, 11 baje tak`
- Click Read request. Draft cards appear. Change one field, for example the quantity. Click Approve. The page jumps to the board.

### 0:40-1:10 Two-phone claim race

- Open `<APP_URL>/v/?view=needs` in two windows at 390 px. Join as "Aman" in one and "Fatima" in the other.
- Pick the Shelter A blankets (30 left). Set the first window's stepper to 10 and the second's to 30. Tap Claim in both at the same moment.
- If the 10 lands first, the second window shows "Only 20 left now" with the stepper reset. If the 30 lands first, the first window loses instead. Retake (reset first) until you get the shot you want.
- Tip: record each window separately and cut them together if the timing is hard.

### 1:10-1:35 Lapse and reopen

- In a volunteer window, claim a small quantity on a need and do not tap Delivered.
- Demo mode window is 120 seconds. Wait. Show the coordinator board at `<APP_URL>/coordinator/?view=board` while it counts down.
- The claim turns "Lapsed" and the quantity returns to the need. Cut to the inbox for the "Kambal Run: claim lapsed" email.
- Trim the 120 seconds of waiting when you edit.

### 1:35-1:50 Delivered

- In a volunteer window, claim a quantity, open `<APP_URL>/v/?view=mine`, tap Delivered before 120 s. Show the green check, then the coordinator board's progress bar.

### 1:50-2:10 Uncovered tonight

- URL: `<APP_URL>/uncovered/`. Take it after the claims above so some needs are partly covered.

### 2:10-2:35 Architecture and race proof

- Show `docs/architecture.png`.
- Run in a terminal (set `KR_API_URL` to the API URL):

  ```bash
  backend/.venv/Scripts/python scripts/race.py --api <API_URL>
  ```

  Expect: won 6, refused 14, invariant held: yes. This needs `AWS_REGION` set.

### 2:35-2:55 Summary and honest line

- Show the night summary only if it was built. Then say the shelters are simulated.

## Recording tips

- 1080p. Phone screens via browser device mode (390 px) or two real phones.
- Captions on; judges often watch muted.
- No faces of strangers, no shelter residents.
- Run the reset command before every take.
