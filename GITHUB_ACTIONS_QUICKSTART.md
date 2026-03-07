# GitHub Actions CI/CD - Quick Start Guide

## 5-Minute Setup

### 1. Add GitHub Secrets (2 minutes)

Go to **Settings → Secrets and variables → Actions** and add:

| Secret Name | Value | Example |
|-------------|-------|---------|
| `SLACK_WEBHOOK_URL` | Your Slack webhook | `https://hooks.slack.com/services/T.../B.../X...` |
| `EMAIL_SERVER` | SMTP server | `smtp.gmail.com` |
| `EMAIL_PORT` | SMTP port | `587` |
| `EMAIL_USERNAME` | Email account | `your-email@gmail.com` |
| `EMAIL_PASSWORD` | App password | (Gmail app-specific password) |
| `NOTIFICATION_EMAIL` | Recipient email | `team@example.com` |

**Getting Slack Webhook:**
1. Go to https://api.slack.com/apps
2. Create New App → From scratch
3. Name: "LendAutomate CI/CD"
4. Enable Incoming Webhooks
5. Add New Webhook to Workspace
6. Copy webhook URL to `SLACK_WEBHOOK_URL` secret

### 2. Enable Branch Protection (2 minutes)

Go to **Settings → Branches** and add rule for `main`:

- ✅ Require status checks: `test`
- ✅ Require branches up to date
- ✅ Require code reviews: 1 approval
- ✅ Dismiss stale reviews

### 3. Push Changes (1 minute)

```bash
git add .github/workflows/ CI_CD_SETUP.md
git commit -m "Add GitHub Actions CI/CD pipeline"
git push origin main
```

---

## What Happens Now

### On Every Pull Request
1. ✅ Runs all Vitest tests
2. ✅ Generates coverage report
3. ✅ Posts results to PR comment
4. ✅ Blocks merge if tests fail

### On Test Failure
1. 🔔 Slack notification sent
2. 📧 Email notification sent
3. 🚫 PR merge blocked
4. 📊 Coverage report available

---

## Common Commands

```bash
# Run tests locally
pnpm test

# Run specific test file
pnpm test server/portalSettings.test.ts

# Run tests with coverage
pnpm test --coverage

# Watch mode (re-run on file changes)
pnpm test --watch
```

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| Tests fail in CI but pass locally | Check Node version: `node --version` (should be 20.x) |
| Slack notifications not working | Verify webhook URL in secrets, test manually |
| Email not sending | Check SMTP credentials, enable "Less secure apps" if Gmail |
| Tests taking too long | Check for missing mocks, reduce timeouts |

---

## Next Steps

1. ✅ Create first PR to test the pipeline
2. ✅ Verify Slack/email notifications work
3. ✅ Review test results in PR comment
4. ✅ Merge PR once tests pass
5. ✅ Monitor GitHub Actions tab for workflow runs

---

## Files Added

- `.github/workflows/test.yml` - Main test workflow
- `.github/workflows/notify.yml` - Notification workflow
- `CI_CD_SETUP.md` - Detailed setup guide
- `GITHUB_ACTIONS_QUICKSTART.md` - This file

---

## Support

For detailed information, see `CI_CD_SETUP.md`

For issues:
1. Check GitHub Actions logs
2. Review workflow YAML syntax
3. Verify all secrets are set correctly
4. Test locally with `pnpm test`
