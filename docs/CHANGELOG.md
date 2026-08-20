# Changelog

## 0.1.0

Initial release.

- Status bar widget showing this month's GitHub Copilot premium request usage and overage
  spend, with a per-model breakdown tooltip.
- Auto-refresh on a configurable interval, with graceful fallback to the last known good
  snapshot on transient failures.
- Authentication via VS Code's built-in GitHub login, with a personal-access-token fallback
  stored in SecretStorage.
- Optional monthly overage budget alert (`aiSpendGuard.monthlyOverageBudgetUsd`).
- Commands: refresh now, show usage report (JSON), toggle status bar item, show output log,
  set/update GitHub access, sign out, run diagnostics.
