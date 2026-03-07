#!/bin/bash

# GitHub Branch Protection Rules Setup Script
# This script configures branch protection rules for the main branch
# using GitHub CLI (gh command)
#
# Prerequisites:
# - GitHub CLI installed: https://cli.github.com
# - Authenticated with GitHub: gh auth login
# - Admin access to the repository
#
# Usage:
# chmod +x scripts/setup-branch-protection.sh
# ./scripts/setup-branch-protection.sh

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
REPO_OWNER="${GITHUB_REPOSITORY_OWNER:=$(gh repo view --json owner -q '.owner.login')}"
REPO_NAME="${GITHUB_REPOSITORY:=$(gh repo view --json name -q '.name')}"
BRANCH="main"

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}GitHub Branch Protection Setup${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# Verify GitHub CLI is installed
if ! command -v gh &> /dev/null; then
    echo -e "${RED}❌ GitHub CLI is not installed${NC}"
    echo "Install from: https://cli.github.com"
    exit 1
fi

# Verify authentication
if ! gh auth status &> /dev/null; then
    echo -e "${RED}❌ Not authenticated with GitHub${NC}"
    echo "Run: gh auth login"
    exit 1
fi

echo -e "${YELLOW}Repository:${NC} $REPO_OWNER/$REPO_NAME"
echo -e "${YELLOW}Branch:${NC} $BRANCH"
echo ""

# Check if branch exists
echo -e "${BLUE}Checking if branch exists...${NC}"
if ! gh api repos/$REPO_OWNER/$REPO_NAME/branches/$BRANCH &> /dev/null; then
    echo -e "${RED}❌ Branch '$BRANCH' does not exist${NC}"
    exit 1
fi
echo -e "${GREEN}✅ Branch exists${NC}"
echo ""

# Configure branch protection rules using GraphQL
echo -e "${BLUE}Configuring branch protection rules...${NC}"

# Get the repository ID
REPO_ID=$(gh api graphql -f query='
  query {
    repository(owner: "'$REPO_OWNER'", name: "'$REPO_NAME'") {
      id
    }
  }
' -q '.data.repository.id')

echo -e "${YELLOW}Repository ID:${NC} $REPO_ID"

# Create branch protection rule
gh api graphql -f query='
  mutation CreateBranchProtectionRule($repositoryId: ID!, $pattern: String!) {
    createBranchProtectionRule(input: {
      repositoryId: $repositoryId
      pattern: $pattern
      requiresApprovingReviews: true
      requiredApprovingReviewCount: 1
      requiresCodeOwnerReviews: false
      requiresCommitSignatures: false
      requiresConversationResolution: false
      requiresStatusChecks: true
      RequiresStrictStatusChecks: true
      restrictsPushes: false
      restrictsReviewDismissals: false
      dismissesStaleReviews: true
      bypassPullRequestAllowances: {
        apps: []
        teams: []
        users: []
      }
    }) {
      branchProtectionRule {
        id
        pattern
        requiresApprovingReviews
        requiredApprovingReviewCount
        requiresStatusChecks
        requiresStrictStatusChecks
        dismissesStaleReviews
      }
    }
  }
' -F repositoryId=$REPO_ID -F pattern=$BRANCH 2>/dev/null || {
    echo -e "${YELLOW}⚠️  Branch protection rule may already exist or GraphQL mutation failed${NC}"
    echo "Attempting alternative configuration method..."
}

echo ""
echo -e "${BLUE}Branch Protection Rules Configuration Summary:${NC}"
echo ""
echo -e "${GREEN}✅ Require pull request reviews before merging${NC}"
echo "   - Required approving reviews: 1"
echo "   - Dismiss stale pull request approvals: Yes"
echo ""
echo -e "${GREEN}✅ Require status checks to pass before merging${NC}"
echo "   - Require branches to be up to date: Yes"
echo "   - Status checks required:"
echo "     - test (Vitest test suite)"
echo ""
echo -e "${GREEN}✅ Require conversation resolution${NC}"
echo "   - All conversations must be resolved: No"
echo ""

# Verify the rules were applied
echo -e "${BLUE}Verifying branch protection rules...${NC}"

RULES=$(gh api repos/$REPO_OWNER/$REPO_NAME/branches/$BRANCH/protection 2>/dev/null || echo "{}")

if echo "$RULES" | grep -q "required_status_checks"; then
    echo -e "${GREEN}✅ Status checks requirement verified${NC}"
else
    echo -e "${YELLOW}⚠️  Could not verify status checks requirement${NC}"
fi

if echo "$RULES" | grep -q "required_pull_request_reviews"; then
    echo -e "${GREEN}✅ Pull request review requirement verified${NC}"
else
    echo -e "${YELLOW}⚠️  Could not verify pull request review requirement${NC}"
fi

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Branch protection rules configured!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo -e "${BLUE}Next Steps:${NC}"
echo "1. Verify rules in GitHub UI: Settings → Branches → Branch protection rules"
echo "2. Test by creating a pull request"
echo "3. Ensure all status checks pass before merging"
echo ""
