# Branch Protection Rules - Verification and Testing Guide

This guide provides step-by-step instructions to verify and test the branch protection rules configured for the main branch.

---

## Pre-Testing Checklist

Before testing the branch protection rules, ensure:

- ✅ Branch protection rules are configured for main branch
- ✅ GitHub Actions workflows are set up and passing
- ✅ At least one successful workflow run has completed
- ✅ You have write access to the repository
- ✅ You have a test branch to work with

---

## Test 1: Verify Protection Rules Are Active

### Step 1: Check Rules in GitHub UI

1. Go to your GitHub repository
2. Navigate to **Settings → Branches**
3. Look for the rule for `main` branch
4. Verify the following settings are enabled:
   - ✅ Require a pull request before merging
   - ✅ Require approvals (1 minimum)
   - ✅ Dismiss stale pull request approvals
   - ✅ Require status checks to pass before merging
   - ✅ Require branches to be up to date before merging

### Expected Result

All settings should be visible and enabled. If any are missing, review the BRANCH_PROTECTION_SETUP.md guide to reconfigure.

---

## Test 2: Cannot Merge Without Approval

### Objective

Verify that PRs cannot be merged without at least one approval.

### Steps

1. Create a new branch:
   ```bash
   git checkout -b test/no-approval
   ```

2. Make a small change:
   ```bash
   echo "# Test PR" >> README.md
   git add README.md
   git commit -m "test: verify approval requirement"
   git push origin test/no-approval
   ```

3. Create a pull request on GitHub

4. **Do NOT approve the PR**

5. Try to merge the PR

### Expected Result

❌ **Merge button should be disabled** with message:
- "This branch has 1 failing check"
- "At least 1 approving review is required"

If you can merge without approval, the protection rules are not properly configured.

---

## Test 3: Cannot Merge Without Passing Tests

### Objective

Verify that PRs cannot be merged if tests fail.

### Steps

1. Create a new branch:
   ```bash
   git checkout -b test/failing-tests
   ```

2. Break a test intentionally (for testing only):
   ```bash
   # Edit one of the test files to make a test fail
   # For example, change an assertion to fail
   ```

3. Commit and push:
   ```bash
   git add .
   git commit -m "test: intentionally break test for verification"
   git push origin test/failing-tests
   ```

4. Create a pull request on GitHub

5. Wait for GitHub Actions to run tests

6. Get approval from another team member (or use your own account)

7. Try to merge the PR

### Expected Result

❌ **Merge button should be disabled** with message:
- "This branch has 1 failing check"
- "test — Tests failed"

The PR cannot be merged until tests pass.

### Cleanup

1. **Do NOT merge this PR**
2. Delete the branch: `git branch -D test/failing-tests`
3. Delete the remote branch: `git push origin --delete test/failing-tests`

---

## Test 4: Can Merge With Approval and Passing Tests

### Objective

Verify that PRs can be merged when all requirements are met.

### Steps

1. Create a new branch:
   ```bash
   git checkout -b test/all-checks-pass
   ```

2. Make a valid change:
   ```bash
   echo "# Documentation update" >> docs/test.md
   git add docs/test.md
   git commit -m "docs: add test documentation"
   git push origin test/all-checks-pass
   ```

3. Create a pull request on GitHub

4. Wait for GitHub Actions to run tests

5. Get approval from another team member (or use a different account)

6. Verify merge button is enabled

7. Click **Merge pull request**

### Expected Result

✅ **Merge button should be enabled** when:
- Tests pass (all status checks are green)
- PR has at least 1 approval
- Branch is up to date with main

PR should merge successfully.

---

## Test 5: Cannot Merge Stale Branch

### Objective

Verify that PRs cannot be merged if the branch is out of date with main.

### Steps

1. Create a new branch:
   ```bash
   git checkout -b test/stale-branch
   ```

2. Make a change and push:
   ```bash
   echo "# Change 1" >> file1.md
   git add file1.md
   git commit -m "feat: change 1"
   git push origin test/stale-branch
   ```

3. Create a pull request on GitHub

4. Get approval from another team member

5. **Meanwhile**, make another change directly to main:
   ```bash
   git checkout main
   git pull origin main
   echo "# Change to main" >> file2.md
   git add file2.md
   git commit -m "feat: change to main"
   git push origin main
   ```

6. Go back to the PR and try to merge

### Expected Result

❌ **Merge button should be disabled** with message:
- "This branch has 1 failing check"
- "This branch is out-of-date with the base branch"

The PR cannot be merged until the branch is updated with main.

### Cleanup

1. Update the branch:
   ```bash
   git checkout test/stale-branch
   git pull origin main
   git push origin test/stale-branch
   ```

2. The merge button should now be enabled

3. Merge the PR

---

## Test 6: Verify Status Checks Display

### Objective

Verify that GitHub Actions status checks are properly displayed in PRs.

### Steps

1. Create a PR with a valid change

2. Wait for GitHub Actions to run

3. In the PR, scroll down to see the status checks section

4. Verify the following checks are displayed:
   - ✅ `test` - Vitest test suite
   - ⚠️ `lint` - ESLint checks (optional)
   - ⚠️ `security` - Security scanning (optional)

### Expected Result

All status checks should be visible with:
- ✅ Green checkmark if passing
- ❌ Red X if failing
- ⏳ Yellow circle if running

---

## Test 7: Verify PR Comment with Test Results

### Objective

Verify that GitHub Actions posts test results to PR comments.

### Steps

1. Create a PR with a valid change

2. Wait for GitHub Actions to complete

3. Scroll down in the PR to see comments

4. Look for a comment from GitHub Actions with test results

### Expected Result

A comment should appear with:
- Test results summary
- Number of tests passed
- Coverage information (if configured)
- Links to detailed logs

---

## Test 8: Verify Slack Notifications (If Configured)

### Objective

Verify that Slack notifications are sent on test failures.

### Steps

1. Create a PR that intentionally fails tests

2. Wait for GitHub Actions to complete

3. Check your Slack workspace for a notification

### Expected Result

A message should appear in Slack with:
- ❌ Test failure notification
- Branch name and author
- Link to workflow run
- Commit message

---

## Test 9: Verify Email Notifications (If Configured)

### Objective

Verify that email notifications are sent on test failures.

### Steps

1. Create a PR that intentionally fails tests

2. Wait for GitHub Actions to complete

3. Check your email inbox

### Expected Result

An email should arrive with:
- Subject: "🚨 Test Suite Failed"
- Branch name and author
- Commit message
- Link to workflow run

---

## Troubleshooting

### Merge Button Still Enabled Despite Failed Tests

**Problem:** Tests are failing but PR can still be merged.

**Solution:**
1. Check if the `test` status check is required
2. Go to **Settings → Branches → Edit rule**
3. Ensure `test` is selected in "Status checks that must pass"
4. Save the rule

### Status Checks Not Appearing

**Problem:** Status checks are not showing in the PR.

**Solution:**
1. Wait for GitHub Actions to complete (can take 2-5 minutes)
2. Refresh the PR page
3. Check GitHub Actions tab to see if workflow ran
4. If workflow didn't run, check `.github/workflows/test.yml` is correct

### Cannot Get Approval from Another User

**Problem:** You're the only person in the repository.

**Solution:**
1. Create a second GitHub account for testing
2. Add it as a collaborator to the repository
3. Use the second account to approve PRs
4. Or temporarily reduce approval requirement to 0 for testing

### Merge Button Grayed Out for Unknown Reason

**Problem:** Cannot determine why merge is blocked.

**Solution:**
1. Hover over the merge button to see the reason
2. Check the PR status checks section
3. Look for any red X marks
4. Review branch protection rules in Settings

---

## Verification Checklist

After completing all tests, verify:

| Test | Status | Notes |
|------|--------|-------|
| Protection rules active | ✅ | Rules visible in Settings |
| Cannot merge without approval | ✅ | Merge blocked without approval |
| Cannot merge with failing tests | ✅ | Merge blocked on test failure |
| Can merge with approval + passing tests | ✅ | Merge succeeds when all checks pass |
| Cannot merge stale branch | ✅ | Merge blocked on out-of-date branch |
| Status checks display | ✅ | All checks visible in PR |
| PR comments with results | ✅ | Test results posted to PR |
| Slack notifications | ✅ | Notifications sent on failure |
| Email notifications | ✅ | Emails sent on failure |

---

## Common Issues and Solutions

### Issue: "Merge blocked but I don't see why"

**Solution:**
1. Click "Show all checks" in the PR
2. Look for any red X marks
3. Hover over status checks for details
4. Check GitHub Actions logs for error messages

### Issue: "Tests pass locally but fail in CI"

**Solution:**
1. Check Node.js version matches CI (20.x)
2. Check environment variables are set correctly
3. Check database is properly initialized
4. Run tests with same environment: `NODE_ENV=test pnpm test`

### Issue: "Approval requirement not enforced"

**Solution:**
1. Verify you're not a repository owner (owners can bypass)
2. Check branch protection rule is properly saved
3. Refresh the page
4. Try from a different browser/account

---

## Best Practices Going Forward

### 1. Always Test Locally First

```bash
# Before pushing
pnpm test

# Before creating PR
pnpm test --coverage
```

### 2. Keep Branches Up to Date

```bash
# Update your branch with main
git fetch origin
git rebase origin/main

# Or use merge if you prefer
git merge origin/main
```

### 3. Request Reviews Promptly

After creating a PR, request reviews from team members immediately so the PR doesn't become stale.

### 4. Monitor GitHub Actions

Check the Actions tab regularly to ensure workflows are running correctly and not timing out.

### 5. Document Exceptions

If you need to bypass protection rules, document:
- Why it was necessary
- Who approved it
- When it happened
- What was merged

---

## Next Steps

Once all tests pass:

1. ✅ Branch protection is verified and working
2. ✅ Team understands the protection requirements
3. ✅ CI/CD pipeline is functioning correctly
4. ✅ Ready for production use

**Recommended:** Schedule a team meeting to review the protection rules and ensure everyone understands the process.

---

## References

- [GitHub Branch Protection Documentation](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches)
- [GitHub Status Checks](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories/about-status-checks)
- [GitHub Actions Documentation](https://docs.github.com/en/actions)
