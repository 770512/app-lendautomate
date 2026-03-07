# GitHub Actions CI/CD Setup Guide

This document describes the GitHub Actions CI/CD pipeline configured for the Mortgage Automator project, including automated testing, notifications, and branch protection rules.

---

## Overview

The CI/CD pipeline automatically runs the Vitest regression test suite on every pull request and commit to protected branches. The pipeline includes:

- **Automated Testing**: Runs all Vitest test suites (Portal Settings, Lead Conversion, Integration)
- **Coverage Reporting**: Generates code coverage reports and uploads to Codecov
- **PR Comments**: Posts test results directly to pull requests
- **Notifications**: Sends Slack and email notifications on test failures
- **Security Scanning**: Runs ESLint, TypeScript checks, and npm audit
- **Branch Protection**: Requires passing tests before merging to main/develop

---

## Workflows

### 1. test.yml - Main Test Workflow

**Triggers:**
- Push to `main`, `develop`, or `staging` branches
- Pull requests to `main`, `develop`, or `staging` branches

**Jobs:**

#### Test Job
- Sets up MySQL test database
- Runs three test suites:
  - `portalSettings.test.ts` - 28 test cases for portal settings
  - `leadConversion.test.ts` - 45 test cases for lead conversion
  - `portalAndLeadIntegration.test.ts` - 30+ integration test cases
- Generates coverage reports
- Uploads coverage to Codecov
- Posts test results to PR comments

**Environment Variables:**
```bash
DATABASE_URL=mysql://root:root@127.0.0.1:3306/mortgage_automator_test
NODE_ENV=test
```

#### Lint Job
- Runs ESLint with zero warnings policy
- Checks TypeScript types
- Continues on error (non-blocking)

#### Security Job
- Runs Snyk security scanning (requires `SNYK_TOKEN`)
- Runs npm audit
- Continues on error (non-blocking)

### 2. notify.yml - Notification Workflow

**Triggers:**
- Runs after test.yml workflow completes

**Jobs:**

#### Slack Notification
- Sends formatted message to Slack on test failure
- Includes workflow details, branch, author, commit message
- Provides links to workflow run and commit

#### Email Notification
- Sends email notification on test failure
- Includes detailed failure report
- Requires email configuration in secrets

---

## Setup Instructions

### Step 1: Create GitHub Secrets

Add the following secrets to your GitHub repository (Settings → Secrets and variables → Actions):

#### Required Secrets

**SLACK_WEBHOOK_URL**
- Slack webhook URL for notifications
- Create at: https://api.slack.com/messaging/webhooks
- Format: `https://hooks.slack.com/services/YOUR/WEBHOOK/URL`

**EMAIL_SERVER**
- SMTP server address (e.g., `smtp.gmail.com`)

**EMAIL_PORT**
- SMTP port (e.g., `587` for TLS, `465` for SSL)

**EMAIL_USERNAME**
- Email account username

**EMAIL_PASSWORD**
- Email account password or app-specific password

**NOTIFICATION_EMAIL**
- Email address to receive notifications

#### Optional Secrets

**SNYK_TOKEN**
- Snyk API token for security scanning
- Get from: https://app.snyk.io/account/api-token

**CODECOV_TOKEN**
- Codecov token for coverage reporting
- Get from: https://codecov.io

### Step 2: Configure Branch Protection Rules

1. Go to repository Settings → Branches
2. Click "Add rule" under Branch protection rules
3. Configure for `main` branch:

**Branch name pattern:** `main`

**Require status checks to pass before merging:**
- ✅ test (required)
- ✅ lint (optional)
- ✅ security (optional)

**Require branches to be up to date before merging:**
- ✅ Checked

**Require code reviews before merging:**
- ✅ Checked (recommended: 1 review)

**Dismiss stale pull request approvals when new commits are pushed:**
- ✅ Checked

**Require approval of the most recent reviewable push:**
- ✅ Checked

**Restrict who can push to matching branches:**
- ✅ Checked (select appropriate teams/users)

4. Repeat for `develop` branch with similar settings

### Step 3: Enable Codecov (Optional)

1. Visit https://codecov.io
2. Connect your GitHub account
3. Select the repository
4. Copy the Codecov token to GitHub secrets

---

## Test Execution

### Local Testing

Run tests locally before pushing:

```bash
# Install dependencies
pnpm install

# Run all tests
pnpm test

# Run specific test suite
pnpm test server/portalSettings.test.ts

# Run tests with coverage
pnpm test --coverage

# Run tests in watch mode
pnpm test --watch
```

### GitHub Actions Testing

Tests automatically run on:
1. Every pull request to main/develop/staging
2. Every commit to main/develop/staging
3. Results posted to PR comments
4. Failures trigger Slack/email notifications

### Viewing Test Results

**In Pull Request:**
- Test results posted as PR comment
- Status checks shown at bottom of PR

**In GitHub Actions:**
- View detailed logs at Actions tab
- Download coverage reports
- View test artifacts

**In Codecov:**
- View coverage trends
- Compare coverage between commits
- Set coverage targets

---

## Troubleshooting

### Tests Failing Locally but Passing in CI

**Common Causes:**
- Different Node.js versions
- Different database state
- Environment variable differences

**Solution:**
```bash
# Use same Node version as CI
nvm use 20

# Clear node_modules and reinstall
rm -rf node_modules pnpm-lock.yaml
pnpm install

# Run tests with CI environment
NODE_ENV=test pnpm test
```

### MySQL Connection Errors

**Error:** `ECONNREFUSED 127.0.0.1:3306`

**Solution:**
- Ensure MySQL is running: `mysql -u root -p`
- Check DATABASE_URL environment variable
- Verify test database exists: `mysql -u root -p -e "SHOW DATABASES;"`

### Slack Webhook Not Working

**Check:**
1. Webhook URL is correct in secrets
2. Webhook URL is not expired
3. Slack workspace permissions allow webhooks
4. Test webhook manually: `curl -X POST -H 'Content-type: application/json' --data '{"text":"Test"}' YOUR_WEBHOOK_URL`

### Email Notifications Not Sending

**Check:**
1. Email credentials are correct
2. SMTP server is accessible
3. App-specific password is used (for Gmail)
4. Email account allows SMTP access

---

## Best Practices

### 1. Write Tests Before Fixing Bugs

When fixing a bug, write a test that reproduces it first:

```bash
# Create test file
touch server/myBugFix.test.ts

# Write test that fails
# Fix the bug
# Test passes
# Commit both test and fix
```

### 2. Keep Tests Fast

- Mock external services
- Use in-memory databases when possible
- Avoid unnecessary delays
- Target: < 30 seconds for full test suite

### 3. Test Coverage Goals

- **Target:** 80%+ code coverage
- **Critical paths:** 100% coverage
- **View coverage:** `pnpm test --coverage`

### 4. PR Review Checklist

Before approving a PR:
- ✅ All tests passing
- ✅ Coverage maintained or improved
- ✅ No security warnings
- ✅ Code review approved
- ✅ Branch up to date with main

### 5. Handling Flaky Tests

If a test fails intermittently:
1. Add retry logic if appropriate
2. Increase timeouts for async operations
3. Mock time-dependent functions
4. Add detailed logging for debugging

---

## Monitoring and Maintenance

### Weekly Tasks

- Review test failure notifications
- Check coverage trends in Codecov
- Update dependencies: `pnpm update`
- Review security scanning results

### Monthly Tasks

- Analyze test execution times
- Identify slow tests and optimize
- Review and update branch protection rules
- Audit GitHub Actions usage and costs

### Quarterly Tasks

- Review test strategy and coverage goals
- Update CI/CD documentation
- Plan for new test requirements
- Evaluate new testing tools

---

## Advanced Configuration

### Custom Test Reporters

Modify `.github/workflows/test.yml` to use different reporters:

```yaml
- name: Run tests with custom reporter
  run: pnpm test --reporter=html --reporter=json
```

### Parallel Test Execution

Enable parallel test execution for faster CI:

```yaml
- name: Run tests in parallel
  run: pnpm test --threads 4
```

### Conditional Test Execution

Run different tests based on changed files:

```yaml
- name: Detect changed files
  uses: dorny/paths-filter@v2
  id: changes
  with:
    filters: |
      portal:
        - 'server/portalSettings.test.ts'
      leads:
        - 'server/leadConversion.test.ts'

- name: Run portal tests
  if: steps.changes.outputs.portal == 'true'
  run: pnpm test server/portalSettings.test.ts
```

---

## Support and Questions

For issues or questions about the CI/CD setup:

1. Check GitHub Actions logs for detailed error messages
2. Review this documentation
3. Consult Vitest documentation: https://vitest.dev
4. Check GitHub Actions documentation: https://docs.github.com/en/actions

---

## References

- [GitHub Actions Documentation](https://docs.github.com/en/actions)
- [Vitest Documentation](https://vitest.dev)
- [Codecov Documentation](https://docs.codecov.io)
- [Slack Webhooks](https://api.slack.com/messaging/webhooks)
