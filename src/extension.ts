import * as vscode from "vscode";
import { readConfig, onConfigChanged, type GuardConfig } from "./config";
import { Logger } from "./logger";
import { StatusBarController } from "./statusBarController";
import { getToken, updateTokenInteractive, clearToken, type ResolvedToken } from "./github/authManager";
import { fetchPremiumRequestUsage, resolveLogin } from "./github/billingClient";
import { runDiagnostics } from "./diagnostics";
import type { GuardError, SpendSnapshot } from "./types";

const REFRESH_COMMAND = "aiSpendGuard.refreshNow";
const LAST_ALERT_DAY_KEY = "aiSpendGuard.lastBudgetAlertDay";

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
  const resolved = await getToken(context, config.authMode, logger);

  if (!resolved) {
    lastError = "no_token";
    lastErrorDetail = "No GitHub token available yet.";
    lastAuthSource = "none";
    statusBar.renderError("Run 'AI Spend Guard: Set/Update GitHub Access' to sign in.");
    return;
  }

  lastAuthSource = resolved.source;
  const identity = await resolveLogin(resolved.token);
  if (!identity) {
    lastError = "unauthorized";
    lastErrorDetail = "Could not resolve the authenticated GitHub user.";
    statusBar.renderError("GitHub token rejected. Run 'AI Spend Guard: Set/Update GitHub Access' again.");
    return;
  }

  const now = new Date();
  const result = await fetchPremiumRequestUsage(identity.login, resolved.token, now.getUTCFullYear(), now.getUTCMonth() + 1);

  if (!result.ok) {
    lastError = result.error;
    lastErrorDetail = result.detail;
    logger.log(`Refresh failed: ${result.error} ${result.detail ?? ""}`);
    if (!force && lastSnapshot) {
      // Keep showing the last good snapshot instead of flashing an error on transient failures.
      statusBar.renderSnapshot(config.statusBarFormat, lastSnapshot);
      return;
    }
    statusBar.renderError(`GitHub API error: ${result.error}${result.error === "bad_request" ? ". Check GitHub Copilot billing access and the requested billing period." : ""}`);
    return;
  }

  lastError = undefined;
  lastErrorDetail = undefined;
  lastSnapshot = result.snapshot;
  lastSuccessfulFetchAt = result.snapshot.fetchedAt;
  statusBar.renderSnapshot(config.statusBarFormat, result.snapshot);
  await checkBudgetAlert(context, config, result.snapshot);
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
  await vscode.workspace.openTextDocument({ content: JSON.stringify(report, null, 2), language: "json" }).then((doc) => {
    void vscode.window.showTextDocument(doc, { preview: true });
  });
}
