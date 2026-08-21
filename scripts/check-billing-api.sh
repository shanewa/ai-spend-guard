#!/usr/bin/env bash
set -euo pipefail

read -rp "GitHub username: " GITHUB_USER
read -rsp "GitHub PAT: " GITHUB_TOKEN
echo

YEAR=$(date -u +%Y)
MONTH=$(date -u +%-m)

curl -i \
  -H "Authorization: Bearer $GITHUB_TOKEN" \
  -H "Accept: application/vnd.github+json" \
  -H "X-GitHub-Api-Version: 2022-11-28" \
  "https://api.github.com/users/$GITHUB_USER/settings/billing/premium_request/usage?year=$YEAR&month=$MONTH"

unset GITHUB_TOKEN GITHUB_USER
