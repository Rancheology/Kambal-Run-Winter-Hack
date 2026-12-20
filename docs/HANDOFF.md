# Kambal Run: handoff

As of Sun 20 Dec 2026: submitted.

## 1. What was built and what works

A coordinator pastes a shelter's WhatsApp-style request. The request can be in English, Hindi or Hinglish.

- An Amazon Nova Lite agent (built with Strands) drafts the needs. You, the coordinator, edit the draft and approve it.
- Volunteers claim part of a need. A DynamoDB conditional update makes sure two claims can never take the same blanket.
- Each claim has a Step Functions delivery window. In demo mode it is 120 seconds. When the window lapses, the claimed quantity reopens and the coordinator gets an email.
- Marking a claim as Delivered stops its timer.
- The uncovered view lists every shelter that still has something unclaimed.
- Stretch features:
  - Night summary. The facts are computed in code. The model writes three sentences. The numbers in those sentences are checked against the facts.
  - An on-the-way email, sent when a claim is made.

Test results:

- Backend: 154 tests pass (pytest and moto). This includes a 20-thread race test.
- Frontend: 156 Playwright tests pass on a mocked API. They include axe accessibility checks in light and dark mode, at 360, 390 and desktop widths.
- Live smoke test: 10 of 10 pass. This includes the CORS preflight.
- Live race: 20 claims of 5 on a need of 30. Six claims won and 14 were refused. The invariant held.
- Live lapse: the quantity reopened after 120 seconds and the email was published.
- Intake eval on Nova Lite: 8 of 8 in two runs. This includes the prompt-injection case.
- Live media capture: the full flow ran end to end on the deployed app and passed 6 of 6.

## 2. Live URLs and names

- App: https://main.d1cdsx4i5fok61.amplifyapp.com
  - Volunteer view: `/v/`
  - Coordinator view: `/coordinator/`
  - Uncovered view: `/uncovered/`
  - Public overview: `/tonight/` (public, read-only)
- API: https://kbywwelx66.execute-api.ap-southeast-2.amazonaws.com
- Region: ap-southeast-2
- CloudFormation stack: `kambal-run`
- Amplify app: `kambal-run` (id `d1cdsx4i5fok61`)

Secrets are not in this repo. The coordinator passcode is in `.secrets/coordinator-passcode.txt`. The alert email address is in `.secrets/alert-email.txt`. The `.secrets/` folder is gitignored.

## 3. What you must do

- [x] Decide on the budget alert: you chose to deploy anyway.
- [x] Refresh docs/media: superseded by the final video. The media in docs/media is older design.
- [x] Email: both SNS subscriptions confirmed for your new address.
- [x] Old address: SNS removes its pending subscription on its own. Nothing to do.
- [ ] Budget: delete the `kambal-run` budget in the first AWS account you used. That is the account your Organization's policy blocked. The budget still alerts your old address.
- [x] Read `README.md` and `docs/WRITEUP.md`.
- [x] README: TODO removed.
- [x] Video: recorded, synced and uploaded as an unlisted video.
- [x] GitHub: public repo https://github.com/Rancheology/Kambal-Run-Winter-Hack, main pushed.
  - Do not commit `PROMPT.txt`. It has your email in an uncommitted edit.
- [x] Submit the form: submitted 20 Dec 2026.
- [ ] After judging: tear down (section 5).

## 4. Cut or unverified

- The coordinator board is one column. The optional two-column layout from 1024 px was skipped.
- The night summary only appears on an empty night in the screenshots. Run it after some deliveries before you record the video.
- The regular Playwright suite runs against a mocked API. The live end-to-end check is the media capture script.
- I did not check real email delivery of the on-the-way email. The topic is published, and you confirmed the subscription.
- Windows static builds put Next's RSC payload where the client returns 404. So the pages switch views with the History API. This works. It is documented in `docs/decisions.md`.
- The delivery window is 120 seconds in demo mode (`DemoMode=true`). For a real night, deploy with `DemoMode=false`.

## 5. Cost and teardown

- Cost figures are as of 19 Dec 2026, the last check. A fresh check on 20 Dec failed because the AWS sign-in had expired.
- Before credits: the `kambal-run` budget shows 96.07 USD spent this month (about 8,906 INR at 92.7 INR per USD).
- After credits: Cost Explorer shows about 0.00 USD month-to-date, so the credits cover it.
- Spending ceiling: 140 USD (raised by the user from 100). The AWS budget `kambal-run` is still set to 100 USD monthly (excluding credits), with alerts at 50, 80 and 100 percent. The 50% and 80% alerts have fired; 100% had not as of 19 Dec. Raise the budget to 140 USD in the Billing console if you want the alerts to match.
- Not checked: which services make up the 96 USD before credits, and whether any of it predates this project. The project's own usage (Bedrock, Lambda, DynamoDB, Step Functions, SNS, Amplify) was tiny.
- Cost Explorer lags about a day.

Teardown, when the project is over:

1. Delete the stack:
   `cd backend && .venv/Scripts/sam delete --stack-name kambal-run --region ap-southeast-2`
2. Delete the Amplify app:
   `aws amplify delete-app --app-id d1cdsx4i5fok61 --region ap-southeast-2`
3. Delete the budget:
   `aws budgets delete-budget --account-id <your account id> --budget-name kambal-run`
4. Optional: delete the SAM artifacts bucket stack `aws-sam-cli-managed-default`.
