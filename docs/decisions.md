# Decisions

Short log of choices made during the autonomous build. Newest last.

- 2026-12-19 04:57 IST: Region is ap-southeast-2 (Sydney), read from `aws configure get region`; matches the spec's new-sign-up note for India. Console check of the account's assigned Region is pending working credentials.
- 2026-12-19 04:57 IST: AWS credentials expired at start (`aws login` session cannot refresh: missing signin:CreateOAuth2Token). All AWS work waits; local build and moto tests go ahead. The orchestrator retries before each AWS step.
- 2026-12-19 04:57 IST: SAM CLI is not installed system-wide. It is installed with pip inside backend/.venv (project-local), per the no-system-installs rule.
- 2026-12-19 04:57 IST: GitHub CLI (gh) is not installed, so no private GitHub repo is created. The user creates it and pushes before submitting.
- 2026-12-19 04:57 IST: Spend ceiling is 100 USD (from the prompt settings, overriding the spec's 25 USD default). The AWS budget `kambal-run` uses 100 USD.
- 2026-12-19 04:57 IST: Implementers run in git worktrees (their agent file sets isolation: worktree). Tester and reviewer work in the same worktree; the orchestrator commits there after PASS and merges into main.
- 2026-12-19 04:57 IST: Bootstrap and status/doc updates by the mechanic that hold no code are checked by the orchestrator reading the diff, not by the reviewer subagent.
