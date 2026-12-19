# Kambal Run: writeup

All shelters and volunteers are simulated and labelled "(simulated)".

## Inspiration

A caretaker sends a message at 9 PM. It lands in a WhatsApp group where three people bring blankets and nobody brings socks. I wanted one place where each item is claimed by exactly one person, and where it comes back if they don't show up.

## What it does

- Intake: a coordinator pastes the message in English, Hindi or Hinglish. An agent drafts the needs. The coordinator edits and approves. Nothing goes live before that.
- Split claim: a volunteer claims part of a need. If two people tap at once, one wins and the other sees "Only 20 left now".
- Lapse and reopen: if the delivery window runs out, the quantity goes back on the board and the coordinator gets an email.
- Delivered: the volunteer taps Delivered and it counts once. A late tap after a lapse is refused politely.
- Uncovered tonight: one screen lists shelters with anything still unclaimed, soonest deadline first.

## How we built it

All serverless, in one AWS Region. Amplify Hosting serves a static Next.js app. API Gateway and Lambda (Python) sit in front of one DynamoDB table. A Strands agent on Amazon Bedrock (Nova Lite) reads the messages. Step Functions runs the delivery window. SNS sends the lapse email.

Three hard parts:

1. Exactly-once claims, done with a DynamoDB conditional update on the remaining quantity.
2. A Step Functions callback with a timeout, which reopens a claim that nobody delivered.
3. The AI only drafts. The coordinator's Approve is the only way needs go live.

## Challenges

- Races: two people claiming the same blankets. The condition on `remaining` settles it in the database, not in my code.
- The callback timeout: a callback task waits forever unless it has a timeout, and a late tap and a timeout must never both count.
- Hinglish: messages mix scripts and words like "kambal" and "rajai". I tuned the prompt against an eight-message eval, including one that tries to inject instructions.

## Accomplishments

- Deployed race proof: 20 claims at once, results below.

<!-- RACE_OUTPUT -->

- Intake eval score:

<!-- EVAL_TABLE -->

- 116 backend tests, including a 20-thread local race. Playwright and axe-core run on every screen.

## What we learned

- DynamoDB: a condition expression is a lock you don't have to manage.
- Step Functions: the timeout on a callback task is not optional, and the database condition should decide the outcome, not the workflow.
- Strands on Bedrock: structured output gets you drafts you can validate. The human approval step still matters.

## Out of scope

Logins and accounts, maps and routing, payments or donations of money, photo uploads, WhatsApp integration, real shelters' data.

## What's next

- Move surplus between shelters.
- Photo proof of delivery (the bundle only, never people).
- Try it with a real coordinator.
- WhatsApp intake.
