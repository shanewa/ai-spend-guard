# Changelog

## 0.2.0

- Added a local usage estimate fallback that reads Copilot Chat's own local traces database
  (`agent-traces.db`) when the GitHub billing API isn't reachable for the current account
  (for example, enterprise-managed accounts), or when no GitHub token is set up yet. Requires
  the VS Code setting `github.copilot.chat.otel.dbSpanExporter.enabled`.
- New setting `aiSpendGuard.dataSource` (`auto` / `github-api` / `local-estimate`) to control
  which source is used.
- New command: `AI Spend Guard: Enable Local Usage Estimate (No GitHub Token)`.
- The status bar tooltip and JSON usage report now disclose which data source produced a
  given snapshot.
- New `${source}` status bar template variable.
- Corrected GitHub HTTP `400` responses to map to a new `bad_request` error instead of being
  misreported as `network_error`.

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
