# Kambal Run: voiceover script

Record this over `video/out/kambal-run-draft.mp4` (2:45, 165 s). Times are mm:ss from the start of the render. Pace is about 2.3 words per second, so every line fits its slot with a little air. Where it says silence, say nothing: the screen speaks for itself.

**Spoken word count: 204** (limit 330). Stage directions and console notes are not counted.

## Script

| Time | Say |
|---|---|
| 0:00-0:10 | (silence, let the two title lines play) |
| 0:10-0:19 | When a shelter needs blankets, the request lands in a group chat. In this demo, the chat and the shelters are simulated. |
| 0:20-0:27 | Three people each offer twenty to Shelter A. Shelter B's request scrolls away, unanswered. |
| 0:28-0:34 | This is Kambal Run. *(then silence while the tagline shows)* |
| 0:34-0:44 | A caretaker sends a message in Hindi, Hinglish or English. |
| 0:44-0:49 | Amazon Nova, on Amazon Bedrock, reads it and drafts a card. |
| 0:49-0:58 | The coordinator checks the draft, corrects the deadline from morning to evening, and approves. |
| 0:58-1:05 | (silence, let the board settle) |
| 1:05-1:10 | Two volunteers see the last blanket. Both tap Claim. |
| 1:10-1:15 | (silence, let the race play) |
| 1:15-1:23 | Each claim is one conditional write in Amazon DynamoDB. One succeeds. The other is told it is gone. |
| 1:23-1:30 | (silence) |
| 1:30-1:35 | No double claims. |
| 1:35-1:41 | A claim holds the blankets for a limited time. |
| 1:41-1:47 | If nobody delivers, AWS Step Functions reopens them by themselves. |
| 1:47-1:55 | Each claim starts a Step Functions workflow. It waits for delivery, then lapses and reopens the items. *(over Console shot 1)* |
| 1:55-2:01 | The public tonight page updates live. |
| 2:01-2:07 | The uncovered page shows what still needs help. |
| 2:07-2:15 | Every item lives in one DynamoDB table. A claim only succeeds if enough items remain. *(over Console shot 2)* |
| 2:15-2:16 | One request, seven AWS services. |
| 2:16-2:18 | Amplify serves the app. *(Amplify lights up at 2:16)* |
| 2:18-2:22 | API Gateway and Lambda handle it. *(API Gateway 2:18, Lambda 2:20)* |
| 2:22-2:24 | Bedrock and DynamoDB do the work. *(both light at 2:22)* |
| 2:24-2:27 | Step Functions keeps time. SNS sends the alert. *(Step Functions 2:24, SNS 2:25)* |
| 2:27-2:35 | (silence) |
| 2:36-2:39 | Kambal Run, built on AWS. |
| 2:39-2:45 | (silence, the URLs stay on screen) |


## Console shot 1: AWS Step Functions (8 s, 1:47-1:55)

Record a screen capture of exactly this:

1. AWS console, Region **ap-southeast-2**, then **Step Functions**, then **State machines**.
2. Open the state machine whose name starts with **ClaimWindow** (from the stack `kambal-run`).
3. Open a recent execution that **LAPSED**. Show the graph view: **WaitForDelivery** (a `lambda:invoke.waitForTaskToken` task with `TimeoutSecondsPath`), then the caught timeout, then **Lapse**, then the end.
4. A **DELIVERED** execution takes the other path and ends at **Delivered** (a Succeed state). Mention it in the voiceover only if there is room. It is not required on screen.
5. Suggested 8 s motion: hold the full graph for about 4 s, then click the **Lapse** step so its input shows `needId` and `claimId` for about 4 s.
6. Tip: before recording, make a claim in the app and wait 2 minutes, so there is a fresh lapsed execution at the top of the list.

## Console shot 2: Amazon DynamoDB (8 s, 2:07-2:15)

1. AWS console, **DynamoDB**, then **Tables**, then **kambal-run**, then **Explore table items**.
2. Show the single-table items (`pk` / `sk`): a **NEED** item with its total, remaining, pending and delivered counts, and its **CLAIM** items with their status (CLAIMED, DELIVERED, LAPSED).
3. The spoken line carries the point: the claim's write is conditional, "only if remaining is at least the quantity". That is why the race in beat 2 has exactly one winner.
4. Do not show the AWS account ID in the console header. Crop or zoom so it is out of frame. The table holds no secrets.

## Optional insert: the SNS alert email

A 2-3 second still of the alert email ("1 blankets for Shelter A (simulated) were not delivered in time and are open again..."), placed just after 1:47 or inside Console shot 1. Crop it so no email address is visible, neither the sender nor the recipient.

## Recording tips

- Keep the mic about a hand-width from your mouth, slightly off to the side, to avoid breath pops.
- Record 10 s of room tone first, with no speaking. It helps if you need to fill gaps or clean up noise.
- Read slower than feels natural. Plain and calm beats fast. Take a breath at every full stop.
- Stay silent, or nearly so, for the first 10 s, and let the visuals carry the silent stretches marked above.
