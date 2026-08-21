# AI Spend Guard

<p align="center">
  <img src="assets/ai-spend-guard_large_logo.png" alt="AI Spend Guard logo" width="320" />
</p>

Keep an eye on your GitHub Copilot spend without leaving VS Code. AI Spend Guard adds a
status bar item that shows how many premium requests you've used this month and how much
overage that has cost, refreshed automatically in the background.

## Features

- **Status bar widget** — shows premium request count and USD overage cost for the current
  calendar month, with a hover tooltip that breaks usage down by model.
- **Auto-refresh** — polls GitHub on a configurable interval; keeps showing the last known
  good value if a refresh temporarily fails.
- **Budget alerts** — optionally set a monthly overage budget in USD and get a one-time
  warning notification when you cross it.
- **Flexible authentication** — signs in with VS Code's built-in GitHub account first; if
  that doesn't have the right access, falls back to a personal access token stored securely
  in VS Code's SecretStorage (never written to disk in plain text, never logged).
- **Self-service diagnostics** — a single command dumps the current auth mode, resolved
  GitHub login, token scopes, and last error, so you can troubleshoot without digging through
  logs.
- **Local usage estimate fallback** — when the GitHub billing API isn't reachable for your
  account (for example, enterprise-managed accounts), AI Spend Guard can estimate your
  Copilot spend from Copilot Chat's own local traces database instead, without any GitHub
  token at all. The status bar and tooltip always show which source produced the numbers.

## Commands

| Command | Description |
| --- | --- |
| `AI Spend Guard: Refresh Usage Now` | Force an immediate refresh. |
| `AI Spend Guard: Show Usage Report (JSON)` | Open the last fetched usage snapshot as JSON. |
| `AI Spend Guard: Toggle Status Bar Item` | Show/hide the status bar widget. |
| `AI Spend Guard: Show Output Log` | Open the extension's output channel. |
| `AI Spend Guard: Set/Update GitHub Access` | (Re)authenticate — VS Code GitHub login or a PAT. |
| `AI Spend Guard: Sign Out / Clear Stored Token` | Remove the stored personal access token. |
| `AI Spend Guard: Run Diagnostics` | Show a JSON report for troubleshooting. |
| `AI Spend Guard: Enable Local Usage Estimate (No GitHub Token)` | Turn on Copilot Chat's local traces database as a usage source. |

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `aiSpendGuard.refreshIntervalMinutes` | `15` | How often to refresh usage data. |
| `aiSpendGuard.staleAfterMinutes` | `120` | Reserved for future stale-data warnings. |
| `aiSpendGuard.statusBarFormat` | `$(pulse) Copilot: ${premiumUsed} req · ${costUsd}` | Status bar template. Supports `${premiumUsed}`, `${costUsd}`, `${planLabel}`, `${asOfDate}`. |
| `aiSpendGuard.monthlyOverageBudgetUsd` | `0` | Warn once per day when this month's overage spend exceeds this USD amount. `0` disables the alert. |
| `aiSpendGuard.authMode` | `auto` | `auto` tries the built-in VS Code GitHub login first, then falls back to a PAT. `pat` always uses a personal access token. |
| `aiSpendGuard.dataSource` | `auto` | `auto` prefers the GitHub billing API and falls back to the local traces database when GitHub rejects the request or no token is set up. `github-api` never falls back. `local-estimate` always reads only the local traces database. |

## Authentication & privacy

AI Spend Guard needs a GitHub token that's allowed to read your own Copilot billing data:

1. By default it first tries VS Code's built-in GitHub sign-in.
2. If that account/session isn't permitted to read billing data, run
   **AI Spend Guard: Set/Update GitHub Access** and paste a **fine-grained personal access
   token** with the **Plan (read-only)** account permission enabled. It's stored only in VS
   Code's encrypted SecretStorage.

The token is sent only to `https://api.github.com` over HTTPS and is never written to disk,
logged, or transmitted anywhere else.

To force the personal access token flow, set `aiSpendGuard.authMode` to `pat` in VS Code
settings, then run **AI Spend Guard: Set/Update GitHub Access**. Create a fine-grained GitHub
PAT at <https://github.com/settings/personal-access-tokens> with **Account permissions >
Plan: Read-only**. This GitHub PAT is different from the Azure DevOps PAT used to publish the
extension.

## Local usage estimate (no GitHub token required)

Some GitHub accounts — most notably enterprise-managed accounts — cannot read Copilot billing
data through the personal API endpoint at all (see **Known limitations** below). For these
cases, AI Spend Guard can read request-level usage directly from Copilot Chat's own local
traces database on disk, and estimate cost from it instead.

To turn this on, run **AI Spend Guard: Enable Local Usage Estimate (No GitHub Token)**. This
sets the VS Code setting `github.copilot.chat.otel.dbSpanExporter.enabled` to `true` (with
your confirmation first) so Copilot Chat starts recording usage locally. A window reload may
be required before data appears.

This path never contacts GitHub's billing API and never requires a token. It's always an
estimate: "premium requests" is a count of local request rows, and cost prefers Copilot's own
reported credit value per row, falling back to a small built-in per-token pricing table only
when that value is missing. The tooltip and JSON report always label which source produced a
given snapshot.

## Known limitations

AI Spend Guard only reads the personal-account billing endpoint
(`/users/{username}/settings/billing/premium_request/usage`). GitHub Enterprise Managed User
(EMU) accounts and other enterprise/organization-provisioned accounts are billed at the
enterprise or organization level and cannot be queried through this endpoint — GitHub returns
a `400 Unable to get billing usage data` error for these accounts even with a valid token. If
you see this error, ask your GitHub organization/enterprise admin whether Copilot usage can be
viewed through enterprise billing settings instead.

GitHub's billing API reports how many premium requests you've *used*, but it does not expose
your plan's total monthly allowance, so AI Spend Guard shows absolute usage and cost rather
than a percentage of quota.

## License

[MIT](LICENSE) © 2026 Shane Wang
