# Design

## Goal

Give VS Code users a always-visible, low-friction view of their GitHub Copilot premium
request usage and overage spend for the current billing month, with enough self-service
tooling to diagnose auth/API problems without contacting a maintainer.

## Data source

GitHub exposes per-user Copilot billing data through REST endpoints under
`/users/{username}/settings/billing/...`. AI Spend Guard calls:

- `GET /user` — resolves the authenticated login and, via the `x-oauth-scopes` response
  header, what scopes the current token has (used only for diagnostics).
- `GET /users/{login}/settings/billing/premium_request/usage?year&month` — itemized premium
  request usage for the current calendar month, broken down by model/SKU.

These numbers (`netQuantity`, `netAmount`) are aggregated client-side into a single
`SpendSnapshot` (total premium requests used, total USD overage, per-model breakdown).

GitHub's API does not return a plan's total monthly premium-request allowance, so the
extension intentionally reports absolute usage/cost rather than a percentage — see the
README's "Known limitations" section.

## Local fallback data source

Some GitHub accounts (notably enterprise-managed accounts) cannot read Copilot billing data
through the personal API endpoint at all, regardless of token permissions. For these cases,
`src/local/` reads request-level usage directly from Copilot Chat's own local traces
database, which sits next to this extension's own globalStorage folder at
`<globalStorage>/../github.copilot-chat/agent-traces.db`. This requires the VS Code setting
`github.copilot.chat.otel.dbSpanExporter.enabled`, which the extension can turn on for the
user via **AI Spend Guard: Enable Local Usage Estimate**, but never silently.

`copilotTracesReader.ts` opens that SQLite file with `sql.js` (a WASM build with no native
bindings, so it works identically across OS/architectures) and returns plain `LocalTraceRow`
objects. `localUsageAggregator.ts` is a pure function, independent of `sql.js` and `vscode`,
that turns those rows into the same `SpendSnapshot` shape the GitHub billing path produces —
preferring the credit value Copilot Chat already recorded per request, and only estimating
cost from token counts (via `modelPricing.ts`) when that value is absent. Every `SpendSnapshot`
carries a `source: "github-api" | "local-estimate"` tag so the status bar, tooltip, and JSON
report can always disclose which path produced a given number.

In `dataSource: "auto"` (the default), `extension.ts` tries the GitHub billing API first and
only reaches for the local traces database when there's no token yet or GitHub rejects the
request for an account/permission reason (`bad_request`, `not_found`, `forbidden`). Users can
also pin the extension to one source or the other via `aiSpendGuard.dataSource`.

## Module boundaries

```
src/
├── extension.ts            # activation, command wiring, refresh loop, budget-alert check
├── config.ts                # typed, clamped reader over VS Code settings
├── logger.ts                 # timestamped wrapper around an OutputChannel
├── types.ts                  # shared response/assembled-data contracts
├── formatTemplate.ts        # pure status bar template substitution (unit-testable, no vscode import)
├── statusBarController.ts   # owns the StatusBarItem, renders snapshots/errors/tooltips
├── diagnostics.ts            # builds a self-troubleshooting report (auth mode, scopes, last error)
├── local/
│   ├── copilotTracesReader.ts  # reads Copilot Chat's local traces DB via sql.js (no GitHub API involved)
│   ├── localUsageAggregator.ts # pure rows -> SpendSnapshot aggregation for the local fallback
│   └── modelPricing.ts         # small built-in per-token pricing table used only when a row has no credit value
└── github/
    ├── authManager.ts        # token resolution: VS Code GitHub session -> PAT (SecretStorage)
    └── billingClient.ts      # HTTP calls to api.github.com, response parsing/error mapping
```

`formatTemplate.ts` is deliberately free of any `vscode` import so it (and anything else that
doesn't need the live API) can be unit tested with plain Vitest, without needing a VS Code
runtime. Code that does need `vscode` (config, logging, auth, status bar) is kept behind thin
wrappers so `extension.ts` stays a straightforward orchestrator.

## Auth flow

```
getToken(context, authMode)
  ├─ authMode == "auto"?
  │    └─ vscode.authentication.getSession("github", ["read:user"], { createIfNone: false })
  │         └─ found -> use it (source: "vscode-session")
  └─ else / not found -> context.secrets.get(PAT key)
       └─ found -> use it (source: "pat")
       └─ not found -> null (caller prompts the user to run "Set/Update GitHub Access")
```

`updateTokenInteractive` follows the same order but is allowed to *create* a VS Code session
(`createIfNone: true`) or prompt via `showInputBox` (password-masked) when neither path
succeeds. The resulting PAT is written to `context.secrets`, never to `globalState` or disk.

## Refresh loop

`extension.ts` schedules `refresh()` on a `setInterval` derived from
`aiSpendGuard.refreshIntervalMinutes`, re-created whenever the relevant settings change.
Each refresh:

1. Resolves a token (see above); if none, renders a "sign in" prompt in the status bar.
2. Resolves the GitHub login for that token.
3. Fetches this month's premium request usage and assembles a `SpendSnapshot`.
4. On success: renders the status bar, updates the cached snapshot, and checks the budget
   alert.
5. On failure: keeps showing the last known good snapshot for background/non-forced refreshes
   (to avoid flapping the UI on transient errors), or shows an explicit error state for a
   user-triggered refresh.

## Budget alert

A single optional setting, `aiSpendGuard.monthlyOverageBudgetUsd`, lets a user set a soft
budget. When the current month's `totalNetAmountUsd` first crosses that budget on a given
day, a warning notification is shown once (tracked via `globalState` keyed by date) rather
than on every refresh.

## Testing strategy

- `formatTemplate`, `billingClient` (response assembly + HTTP status → error mapping), and
  `config` (default/clamping behavior) are pure enough to test directly with Vitest.
- `authManager` depends on `vscode.authentication` and `vscode.window.showInputBox`; those are
  satisfied in tests via a minimal stand-in module aliased to `vscode` in
  `vitest.config.mts` (see `test/mocks/vscode.ts`), combined with a hand-built fake
  `ExtensionContext` for `secrets`/`globalState`.
- `extension.ts` itself is excluded from coverage — it's a thin orchestrator best verified by
  manually running the Extension Development Host.
