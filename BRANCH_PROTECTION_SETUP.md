# GitHub Branch Protection Rules Setup Guide

This guide provides step-by-step instructions for configuring branch protection rules on the main branch to require all status checks to pass before merging.

---

## Overview

Branch protection rules ensure code quality by requiring:

- ✅ All automated tests pass (Vitest test suite)
- ✅ Code reviews are approved (1 approval required)
- ✅ Branches are up to date with main
- ✅ Stale reviews are dismissed
- ✅ All conversations are resolved

---

## Prerequisites

- Admin access to the GitHub repository
- GitHub CLI installed (optional, for automated setup)
- At least one successful workflow run on the main branch

---

## Method 1: Manual Configuration via GitHub UI (Recommended for First-Time Setup)

### Step 1: Navigate to Branch Protection Settings

1. Go to your GitHub repository
2. Click **Settings** (top navigation)
3. Click **Branches** (left sidebar)
4. Click **Add rule** button

### Step 2: Configure Basic Settings

**Branch name pattern:** `main`

This rule will apply to the main branch.

### Step 3: Require Pull Request Reviews

✅ **Require a pull request before merging**
- Checked

✅ **Require approvals**
- Checked
- **Required number of approvals before merging:** `1`

✅ **Dismiss stale pull request approvals when new commits are pushed**
- Checked

This ensures at least one person reviews and approves changes before they can be merged.

### Step 4: Require Status Checks

✅ **Require status checks to pass before merging**
- Checked

✅ **Require branches to be up to date before merging**
- Checked

**Status checks that must pass:**
- Select `test` (the main test workflow job)
- Optionally select `lint` and `security` (non-blocking)

This ensures all tests pass and the branch is current with main.

### Step 5: Additional Security Settings

✅ **Require conversation resolution before merging**
- Checked (optional, but recommended)

This ensures all comments and discussions are resolved.

### Step 6: Restrict Who Can Push

✅ **Restrict who can push to matching branches**
- Checked (optional)
- Select teams/users who can push directly to main (usually just admins)

### Step 7: Save Configuration

Click **Create** button to save the branch protection rule.

---

## Method 2: Automated Configuration via GitHub CLI

### Prerequisites

```bash
# Install GitHub CLI
# macOS
brew install gh

# Ubuntu/Debian
sudo apt-get install gh

# Windows
choco install gh

# Verify installation
gh --version

# Authenticate with GitHub
gh auth login
```

### Run Setup Script

```bash
# Make script executable
chmod +x scripts/setup-branch-protection.sh

# Run the script
./scripts/setup-branch-protection.sh
```

The script will:
1. Verify GitHub CLI authentication
2. Get repository information
3. Create branch protection rules
4. Verify the rules were applied

### Manual GitHub CLI Commands

If you prefer to run individual commands:

```bash
# Get repository ID
REPO_ID=$(gh api graphql -f query='
  query {
    repository(owner: "YOUR_OWNER", name: "YOUR_REPO") {
      id
    }
  }
' -q '.data.repository.id')

# Create branch protection rule
gh api graphql -f query='
  mutation CreateBranchProtectionRule($repositoryId: ID!, $pattern: String!) {
    createBranchProtectionRule(input: {
      repositoryId: $repositoryId
      pattern: $pattern
      requiresApprovingReviews: true
      requiredApprovingReviewCount: 1
      requiresStatusChecks: true
      RequiresStrictStatusChecks: true
      dismissesStaleReviews: true
    }) {
      branchProtectionRule {
        id
        pattern
        requiresApprovingReviews
        requiredApprovingReviewCount
      }
    }
  }
' -F repositoryId=$REPO_ID -F pattern=main
```

---

## Verification

### Check Rules in GitHub UI

1. Go to **Settings → Branches**
2. You should see the branch protection rule for `main`
3. Click on the rule to view details

### Expected Configuration

| Setting | Value |
|---------|-------|
| **Branch pattern** | main |
| **Require PR reviews** | Yes (1 approval) |
| **Dismiss stale reviews** | Yes |
| **Require status checks** | Yes |
| **Status checks** | test |
| **Require up to date** | Yes |
| **Require conversation resolution** | Yes |

### Test the Protection

1. Create a new branch: `git checkout -b test-protection`
2. Make a small change: `echo "test" > test.txt`
3. Commit and push: `git add . && git commit -m "test" && git push origin test-protection`
4. Create a pull request on GitHub
5. Verify that:
   - You cannot merge without approval
   - You cannot merge until tests pass
   - You cannot merge until branch is up to date

---

## Troubleshooting

### "Status checks are not found"

**Problem:** The required status check `test` is not available.

**Solution:**
1. Ensure at least one workflow run has completed successfully
2. Wait a few minutes for GitHub to recognize the status check
3. Refresh the page and try again

### "Cannot create branch protection rule"

**Problem:** Permission denied or other error.

**Solution:**
1. Verify you have admin access to the repository
2. Check that you're authenticated with GitHub CLI: `gh auth status`
3. Try the manual UI method instead

### "Rule already exists"

**Problem:** Branch protection rule already exists for main.

**Solution:**
1. Go to **Settings → Branches**
2. Edit the existing rule to match the desired configuration
3. Or delete and recreate the rule

### Tests Still Failing After Protection Enabled

**Problem:** PRs are blocked because tests fail.

**Solution:**
1. Fix the failing tests locally
2. Commit and push the fix
3. Tests will re-run automatically
4. PR can be merged once tests pass

---

## Best Practices

### 1. Gradual Rollout

If you have existing PRs:
1. Create the branch protection rule
2. Existing PRs may become unmergeable
3. Either merge them before creating the rule, or update them to pass tests

### 2. Status Check Configuration

**Recommended:**
- ✅ `test` - Required (blocks merge if fails)
- ⚠️ `lint` - Optional (informational only)
- ⚠️ `security` - Optional (informational only)

**Reasoning:** Tests are critical and must pass. Linting and security are important but can be fixed after review.

### 3. Review Requirements

**Recommended:** 1 approval minimum

**For larger teams:** Consider 2 approvals for critical changes

**For small teams:** 1 approval is usually sufficient

### 4. Stale Review Dismissal

**Recommended:** Always enabled

This ensures reviews are current with the latest code changes.

### 5. Conversation Resolution

**Recommended:** Enabled

This ensures all discussions are addressed before merging.

---

## Maintenance

### Weekly

- Review branch protection rule settings
- Check if any PRs are blocked
- Verify tests are passing consistently

### Monthly

- Review and update status check requirements
- Adjust approval requirements if needed
- Check GitHub Actions usage and costs

### Quarterly

- Evaluate if protection rules are too strict or too lenient
- Gather team feedback on the process
- Update documentation as needed

---

## Bypassing Protection (Emergency Only)

### Temporarily Disable Protection

If you need to merge a critical fix without going through the normal process:

1. Go to **Settings → Branches**
2. Click the rule for `main`
3. Click **Delete** (at the bottom)
4. Merge your PR
5. **Immediately recreate the rule**

**Warning:** Only use this in genuine emergencies. Maintain audit logs of who disabled protection and why.

### Require Approval to Bypass

For better security:
1. Require 2 approvals instead of 1
2. Require conversation resolution
3. Use GitHub's "Require review from Code Owners" feature

---

## Integration with CI/CD

The branch protection rules work seamlessly with GitHub Actions:

1. When a PR is created, GitHub Actions runs the test workflow
2. The `test` job status is reported to the PR
3. If tests fail, the status check shows as failed
4. The PR cannot be merged until tests pass
5. Once tests pass, the PR can be merged (with approval)

---

## References

- [GitHub Branch Protection Documentation](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches)
- [GitHub Status Checks](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories/about-status-checks)
- [GitHub CLI Documentation](https://cli.github.com/manual)

---

## Support

For issues or questions:

1. Check GitHub's official documentation
2. Review the troubleshooting section above
3. Contact your GitHub organization administrator
4. Open an issue in the repository
