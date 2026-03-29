# GitHub Actions Secrets Setup

This guide explains how to add the two secrets required for the production smoke-test cron to send Slack alerts and verify the authenticated API layer.

---

## Required Secrets

| Secret name | Purpose | Required? |
|---|---|---|
| `SLACK_WEBHOOK_URL` | Posts a Slack message when the smoke test fails | Optional but recommended |
| `SMOKE_SESSION_TOKEN` | Authenticates the `/api/trpc/auth.me` check | Optional — test skipped if absent |

---

## Step 1 — Export the project to GitHub

1. Open the Management UI → **Settings → GitHub**.
2. Choose an owner and repository name, then click **Export**.
3. The code is pushed to a private GitHub repo under your account.

---

## Step 2 — Add secrets to the GitHub repo

1. Go to `https://github.com/<your-org>/<repo>/settings/secrets/actions`.
2. Click **New repository secret** for each secret below.

### `SLACK_WEBHOOK_URL`

1. In Slack, go to **Apps → Incoming Webhooks → Add to Slack**.
2. Choose the channel to post alerts to (e.g. `#ops-alerts`).
3. Copy the webhook URL (format: `https://hooks.slack.com/services/T.../B.../xxx`).
4. Paste it as the secret value.

### `SMOKE_SESSION_TOKEN`

This is the value of the `session` cookie from a logged-in browser session on `app.lendautomate.com`.

1. Log in to `https://app.lendautomate.com`.
2. Open DevTools → Application → Cookies → `app.lendautomate.com`.
3. Copy the value of the cookie named `session` (or `la_session`).
4. Paste it as the secret value.

> **Note:** Session tokens expire. Re-copy the cookie value whenever the smoke test starts failing on the auth check with a 401.

---

## Step 3 — Verify the workflow runs

1. Go to `https://github.com/<your-org>/<repo>/actions`.
2. Find **Production Smoke Test** → click **Run workflow** to trigger it manually.
3. All 12 checks should pass (green). If the auth check fails with 401, refresh the `SMOKE_SESSION_TOKEN` secret.

---

## Cron schedule

The workflow runs **every 15 minutes** (`*/15 * * * *`). GitHub Actions sends an email to the repo owner on any failed run. With `SLACK_WEBHOOK_URL` set, a Slack message is also posted to your chosen channel.
