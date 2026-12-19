# Kambal Run

Kambal Run turns a night shelter's messy winter request into claimable pieces. Each blanket is claimed by exactly one volunteer. If nobody delivers, it goes back on the board.

<!-- GIF: docs/media/race.gif -->

All shelters and volunteers in this project are simulated, and labelled "(simulated)".

## The problem

Every winter, night shelters ask for blankets and warm clothes in WhatsApp messages. Volunteers answer in a group chat, and nobody knows what is already covered. [ONE SOURCED NUMBER: add from your theme research, with link]

## How it works

1. Paste: the coordinator pastes the caretaker's message (English, Hindi or Hinglish).
2. Approve: an agent drafts the needs; the coordinator edits and approves. Nothing goes live before that.
3. Split claims: volunteers claim part of a need; if two race, one wins in full and the other sees "Only 20 left now".
4. Lapse and reopen: a claim has a delivery window; if it passes, the quantity returns to the board and the coordinator gets an email.
5. Uncovered view: one screen lists every shelter that still has something unclaimed, soonest deadline first.

## Architecture

```mermaid
flowchart TB
  phone["Phone browser<br/>(coordinator, shelter, volunteer)"]
  subgraph AWS["AWS (one Region)"]
    direction TB
    amp["Amplify Hosting<br/>static Next.js"]
    apigw["API Gateway<br/>HTTP API"]
    api["ApiFunction<br/>(Python)"]
    intake["IntakeFunction<br/>Strands agent"]
    summ["SummaryFunction<br/>(stretch)"]
    bed["Bedrock<br/>Nova Lite"]
    ddb[("DynamoDB<br/>table kambal-run")]
    sfn["Step Functions Standard<br/>ClaimWindow"]
    cs["ClaimStartFunction<br/>stores task token"]
    lapse["LapseFunction<br/>reopens the claim"]
    sns["SNS topic<br/>kambal-run-alerts"]
  end
  mail["Email alert"]

  phone -- "static files" --> amp
  phone -- "fetch, JSON" --> apigw
  apigw --> api
  apigw --> intake
  apigw --> summ
  intake -- "converse" --> bed
  summ -- "converse" --> bed
  api -- "conditional update" --> ddb
  api -- "StartExecution name=claimId" --> sfn
  api -- "SendTaskSuccess (delivered)" --> sfn
  sfn -- "invoke" --> cs
  cs -- "store task token" --> ddb
  sfn -- "waitForTaskToken + timeout" --> sfn
  sfn -- "on timeout" --> lapse
  lapse -- "conditional update" --> ddb
  lapse -- "publish" --> sns
  sns --> mail

  classDef aws fill:#EEF2FB,stroke:#2F4BA0,stroke-width:2px,color:#1b2a5c
  classDef out fill:#F6F6F6,stroke:#888,color:#333
  class amp,apigw,api,intake,summ,bed,ddb,sfn,cs,lapse,sns aws
  class phone,mail out
  style AWS fill:#FAFBFE,stroke:#2F4BA0,stroke-dasharray:5 3
```

Image version: [docs/architecture.png](docs/architecture.png).

| AWS service | Why |
| --- | --- |
| DynamoDB | One table. Conditional updates make each claim exactly-once. |
| Lambda (Python 3.13) | API, intake, claim start, lapse. No servers. |
| API Gateway (HTTP API) | The JSON API the phone talks to. |
| Step Functions (Standard) | `ClaimWindow` waits for Delivered, or times out and reopens the claim. Express cannot wait for a callback. |
| Bedrock (Amazon Nova Lite, in-Region) | Reads the message into draft needs. Called in the stack's own Region, no cross-Region profile. |
| SNS | Emails the coordinator when a claim lapses. |
| CloudWatch Logs | Lambda logs, 7-day retention. |
| Amplify Hosting | Serves the static Next.js export. |

## The hard parts

**Exactly-once split claims.** A claim is one DynamoDB conditional update. It takes the quantity only if enough is left. Under a race, DynamoDB lets one writer through and refuses the rest with a 409 that carries the current remaining.

```python
table.update_item(
    Key={"pk": f"NEED#{need_id}", "sk": "META"},
    UpdateExpression="SET remaining = remaining - :q, pending = pending + :q, claims.#c = :claim",
    ConditionExpression="attribute_exists(pk) AND remaining >= :q",
    ExpressionAttributeNames={"#c": claim_id},
    ExpressionAttributeValues={":q": qty, ":claim": claim},
    ReturnValues="ALL_NEW",
)
```

Delivered and Lapse both require the claim to be CLAIMED. So a late tap and a timeout can never both count.

**A Step Functions callback with a timeout.** Each claim starts a `ClaimWindow` execution that waits for a task token. A callback task waits forever without a timeout, so the window length is passed as `TimeoutSecondsPath`. On timeout the Lapse function reopens the quantity and publishes to SNS.

**The AI never writes without Approve.** The agent only returns a draft. Needs are created by a separate call that needs the coordinator passcode and the coordinator's edited values.

## Proof

The deployed race: 20 volunteers claim 5 each from a need of 30, at the same moment, against the real API and table.

<!-- RACE_OUTPUT -->

Intake eval: 8 messages, pass bar 7 of 8, and the prompt-injection case must pass.

<!-- EVAL_TABLE -->

Local tests: 116 backend tests (pytest and moto), including a 20-thread local race. Playwright and axe-core run on every screen.

## Run it yourself

Prerequisites: AWS CLI v2, SAM CLI, Python 3.13, Node 20+, and an AWS account with Bedrock model access for Nova Lite.

Region: use the Region your account is assigned. New sign-ups in India are assigned `ap-southeast-2`. The Region is never hard-coded; it comes from `AWS_REGION` or your CLI config.

```bash
export AWS_REGION=<your-region>
export KR_COORDINATOR_KEY=<a passcode, 16+ characters>
export KR_ALERT_EMAIL=<your email>

# backend
cd backend
python -m venv .venv
.venv/Scripts/pip install -r requirements-dev.txt   # Linux/macOS: .venv/bin/pip
sam validate --lint
PIP_NO_DEPS=1 sam build
sam deploy --stack-name kambal-run --region $AWS_REGION --capabilities CAPABILITY_IAM \
  --resolve-s3 --tags project=kambal-run \
  --parameter-overrides CoordinatorKey=$KR_COORDINATOR_KEY AlertEmail=$KR_ALERT_EMAIL
cd ..
```

`PIP_NO_DEPS=1` is needed because the requirements files are locked for Linux, so `sam build` must not resolve them again on your machine.

Confirm the SNS subscription email, or you will get no lapse alerts. Do not save the passcode in `samconfig.toml`.

```bash
# seed, check, race (use .venv/bin/python on Linux/macOS)
backend/.venv/Scripts/python scripts/seed.py
scripts/smoke.sh <API_URL>
backend/.venv/Scripts/python scripts/race.py --api <API_URL>

# frontend (create the Amplify app once)
aws amplify create-app --name kambal-run
aws amplify create-branch --app-id <app-id> --branch-name main
scripts/deploy_frontend.sh

# reset the demo data
backend/.venv/Scripts/python scripts/reset.py
```

`<API_URL>` is the `ApiUrl` stack output. `scripts/reset.py` only touches the `kambal-run` table.

Teardown:

```bash
sam delete --stack-name kambal-run
aws amplify delete-app --app-id <app-id>
aws budgets delete-budget --account-id <account-id> --budget-name kambal-run
```

## Cost

Expected: under $1 (about 93 INR) for the whole build. Set your own budget alarm, for example $5. The build run used a $100 ceiling as a tripwire.

## Honest limits

- The shelters are simulated. No real shelter data is used.
- Volunteers have no real sign-in, only a first name. The coordinator screens use one passcode.
- The passcode sits in the Lambda environment, not Secrets Manager. Secrets Manager costs $0.40 a secret a month, which is too much for a hackathon demo.
- The demo claim window is 120 seconds so a lapse is visible. Real mode uses the deadline plus 30 minutes, clamped from 15 minutes to 6 hours.

## What's next

- Move surplus between shelters.
- Photo proof of delivery (the bundle only, never people).
- Try it with a real coordinator.
- WhatsApp intake.

## Licence and credits

MIT, see [LICENSE](LICENSE). Built for AWS Winter Hacks by WeMakeDevs. Uses Next.js, Strands Agents and Amazon Bedrock.
