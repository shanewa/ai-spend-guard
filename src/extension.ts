import * as vscode from "vscode";
import { readConfig, onConfigChanged, type GuardConfig } from "./config";
import { Logger } from "./logger";
import { StatusBarController } from "./statusBarController";
import { getToken, updateTokenInteractive, clearToken, type ResolvedToken } from "./github/authManager";
import { fetchPremiumRequestUsage, resolveLogin } from "./github/billingClient";
import { readLocalTraceRows, tracesDbExists } from "./local/copilotTracesReader";
import { aggregateLocalUsage } from "./local/localUsageAggregator";
import { runDiagnostics } from "./diagnostics";
import type { GuardError, SpendSnapshot } from "./types";

const REFRESH_COMMAND = "aiSpendGuard.refreshNow";
const LAST_ALERT_DAY_KEY = "aiSpendGuard.lastBudgetAlertDay";
const COPILOT_OTEL_SETTING_SECTION = "github.copilot.chat";
const COPILOT_OTEL_SETTING_KEY = "otel.dbSpanExporter.enabled";

/** Account/permission-shaped GitHub errors worth falling back to the local estimate for, in "auto" mode. */
const ACCOUNT_BLOCKED_ERRORS: GuardError[] = ["bad_request", "not_found", "forbidden"];

let logger: Logger;
let statusBar: StatusBarController;
let refreshTimer: ReturnType<typeof setInterval> | undefined;
let lastSnapshot: SpendSnapshot | undefined;
let lastError: GuardError | undefined;
let lastErrorDetail: string | undefined;
let lastSuccessfulFetchAt: string | undefined;
let lastAuthSource: ResolvedToken["source"] | "none" = "none";

export function activate(context: vscode.ExtensionContext): void {
  logger = new Logger("AI Spend Guard");
  statusBar = new StatusBarController(REFRESH_COMMAND);

  const safeRegister = (command: string, handler: (...args: unknown[]) => unknown) => {
    try {
      context.subscriptions.push(vscode.commands.registerCommand(command, handler));
    } catch (err) {
      logger.log(`Failed to register command ${command}: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  safeRegister(REFRESH_COMMAND, () => refresh(context, true));
  safeRegister("aiSpendGuard.showUsageReport", () => showUsageReport());
  safeRegister("aiSpendGuard.toggleStatusBar", () => statusBar.toggleVisibility());
  safeRegister("aiSpendGuard.showOutputChannel", () => logger.show());
  safeRegister("aiSpendGuard.updateToken", () => handleUpdateToken(context));
  safeRegister("aiSpendGuard.clearToken", () => clearToken(context, logger));
  safeRegister("aiSpendGuard.runDiagnostics", () => handleRunDiagnostics(context));
  safeRegister("aiSpendGuard.enableLocalUsageEstimate", () => handleEnableLocalUsageEstimate(context));

  context.subscriptions.push(
    onConfigChanged(() => {
      scheduleRefresh(context);
    })
  );

  scheduleRefresh(context);
  void refresh(context, false);
}

export function deactivate(): void {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = undefined;
  }
  statusBar?.dispose();
  logger?.dispose();
}

function scheduleRefresh(context: vscode.ExtensionContext): void {
  if (refreshTimer) {
    clearInterval(refreshTimer);
  }
  const config = readConfig();
  refreshTimer = setInterval(() => void refresh(context, false), config.refreshIntervalMinutes * 60_000);
}

async function refresh(context: vscode.ExtensionContext, force: boolean): Promise<void> {
  const config = readConfig();

  if (config.dataSource === "local-estimate") {
    const usedLocal = await tryLocalFallback(context, config);
    if (!usedLocal) {
      lastError = "not_found";
      lastErrorDetail = "No local Copilot Chat usage found yet.";
      statusBar.renderError("No local usage data yet. Use Copilot Chat, then run 'AI Spend Guard: Refresh Usage Now'.");
    }
    return;
  }

  if (config.dataSource === "github-api") {
    await refreshFromApi(context, config, force);
    return;
  }

  // "auto": prefer the GitHub billing API; fall back to the local traces DB only when
  // there's no token yet or GitHub rejects the request for account/permission reasons.
  const apiOutcome = await refreshFromApi(context, config, force);
  if (apiOutcome === "ok") {
    return;
  }
  if (apiOutcome === "no-token" || apiOutcome === "account-blocked") {
    await tryLocalFallback(context, config);
  }
}

type ApiOutcome = "ok" | "no-token" | "account-blocked" | "other-error";

async function refreshFromApi(context: vscode.ExtensionContext, config: GuardConfig, force: boolean): Promise<ApiOutcome> {
  const resolved = await getToken(context, config.authMode, logger);

  if (!resolved) {
    lastError = "no_token";
    lastErrorDetail = "No GitHub token available yet.";
    lastAuthSource = "none";
    if (config.dataSource === "github-api") {
      statusBar.renderError("Run 'AI Spend Guard: Set/Update GitHub Access' to sign in.");
    }
    return "no-token";
  }

  lastAuthSource = resolved.source;
  const identity = await resolveLogin(resolved.token);
  if (!identity) {
    lastError = "unauthorized";
    lastErrorDetail = "Could not resolve the authenticated GitHub user.";
    statusBar.renderError("GitHub token rejected. Run 'AI Spend Guard: Set/Update GitHub Access' again.");
    return "other-error";
  }

  const now = new Date();
  const result = await fetchPremiumRequestUsage(identity.login, resolved.token, now.getUTCFullYear(), now.getUTCMonth() + 1);

  if (!result.ok) {
    lastError = result.error;
    lastErrorDetail = result.detail;
    logger.log(`Refresh failed: ${result.error} ${result.detail ?? ""}`);
    const accountBlocked = ACCOUNT_BLOCKED_ERRORS.includes(result.error);
    if (accountBlocked && config.dataSource === "auto" && tracesDbExists(context)) {
      // Let the caller fall back to the local estimate instead of showing an error here.
      return "account-blocked";
    }
    if (!force && lastSnapshot) {
      // Keep showing the last good snapshot instead of flashing an error on transient failures.
      statusBar.renderSnapshot(config.statusBarFormat, lastSnapshot);
      return "other-error";
    }
    statusBar.renderError(`GitHub API error: ${result.error}${result.error === "bad_request" ? ". Check GitHub Copilot billing access and the requested billing period." : ""}`);
    return accountBlocked ? "account-blocked" : "other-error";
  }

  applySnapshot(context, config, result.snapshot);
  return "ok";
}

/** Reads Copilot Chat's local traces database and, if it has usable rows, renders that instead. */
async function tryLocalFallback(context: vscode.ExtensionContext, config: GuardConfig): Promise<boolean> {
  const rows = await readLocalTraceRows(context, logger);
  if (rows.length === 0) {
    return false;
  }
  const now = new Date();
  const snapshot = aggregateLocalUsage(rows, now.getUTCFullYear(), now.getUTCMonth() + 1);
  if (snapshot.totalPremiumRequests === 0) {
    return false;
  }
  applySnapshot(context, config, snapshot);
  return true;
}

function applySnapshot(context: vscode.ExtensionContext, config: GuardConfig, snapshot: SpendSnapshot): void {
  lastError = undefined;
  lastErrorDetail = undefined;
  lastSnapshot = snapshot;
  lastSuccessfulFetchAt = snapshot.fetchedAt;
  statusBar.renderSnapshot(config.statusBarFormat, snapshot);
  void checkBudgetAlert(context, config, snapshot);
}

async function checkBudgetAlert(context: vscode.ExtensionContext, config: GuardConfig, snapshot: SpendSnapshot): Promise<void> {
  if (config.monthlyOverageBudgetUsd <= 0 || snapshot.totalNetAmountUsd < config.monthlyOverageBudgetUsd) {
    return;
  }
  const today = new Date().toISOString().slice(0, 10);
  const lastAlertDay = context.globalState.get<string>(LAST_ALERT_DAY_KEY);
  if (lastAlertDay === today) {
    return;
  }
  await context.globalState.update(LAST_ALERT_DAY_KEY, today);
  void vscode.window.showWarningMessage(
    `AI Spend Guard: Copilot overage spend ($${snapshot.totalNetAmountUsd.toFixed(2)}) has exceeded your budget of $${config.monthlyOverageBudgetUsd.toFixed(2)} this month.`
  );
}

function showUsageReport(): void {
  if (!lastSnapshot) {
    void vscode.window.showInformationMessage("AI Spend Guard: No usage data fetched yet.");
    return;
  }
  void vscode.workspace.openTextDocument({ content: JSON.stringify(lastSnapshot, null, 2), language: "json" }).then((doc) => {
    void vscode.window.showTextDocument(doc, { preview: true });
  });
}

async function handleUpdateToken(context: vscode.ExtensionContext): Promise<void> {
  const config = readConfig();
  const resolved = await updateTokenInteractive(context, config.authMode, logger);
  if (resolved) {
    void vscode.window.showInformationMessage(
      `AI Spend Guard: Signed in via ${resolved.source === "vscode-session" ? "VS Code GitHub login" : "personal access token"}.`
    );
    await refresh(context, true);
  }
}

async function handleRunDiagnostics(context: vscode.ExtensionContext): Promise<void> {
  const config = readConfig();
  const resolved = await getToken(context, config.authMode, logger);
  const report = await runDiagnostics(
    resolved?.token ?? null,
    lastAuthSource,
    lastError ?? null,
    lastErrorDetail ?? null,
    lastSuccessfulFetchAt ?? null,
    logger
  );
  const extendedReport = {
    ...report,
    dataSource: config.dataSource,
    currentSnapshotSource: lastSnapshot?.source ?? null,
    localTracesDbAvailable: tracesDbExists(context)
  };
  await vscode.workspace.openTextDocument({ content: JSON.stringify(extendedReport, null, 2), language: "json" }).then((doc) => {
    void vscode.window.showTextDocument(doc, { preview: true });
  });
}

async function handleEnableLocalUsageEstimate(context: vscode.ExtensionContext): Promise<void> {
  const copilotChatConfig = vscode.workspace.getConfiguration(COPILOT_OTEL_SETTING_SECTION);
  const alreadyEnabled = copilotChatConfig.get<boolean>(COPILOT_OTEL_SETTING_KEY) === true;
  if (alreadyEnabled) {
    void vscode.window.showInformationMessage("AI Spend Guard: Local usage estimate is already enabled.");
    await refresh(context, true);
    return;
  }

  const choice = await vscode.window.showInformationMessage(
    "AI Spend Guard can estimate Copilot usage from Copilot Chat's own local traces database, without any GitHub token. This requires enabling a VS Code setting and may need a window reload to take effect. Enable it now?",
    "Enable",
    "Cancel"
  );
  if (choice !== "Enable") {
    return;
  }

  await copilotChatConfig.update(COPILOT_OTEL_SETTING_KEY, true, vscode.ConfigurationTarget.Global);
  logger.log(`Set ${COPILOT_OTEL_SETTING_SECTION}.${COPILOT_OTEL_SETTING_KEY} = true`);
  void vscode.window.showInformationMessage(
    "AI Spend Guard: Local usage estimate enabled. Reload the window if usage doesn't appear after using Copilot Chat."
  );
  await refresh(context, true);
}
