import * as vscode from "vscode";

export interface GuardConfig {
  refreshIntervalMinutes: number;
  staleAfterMinutes: number;
  statusBarFormat: string;
  monthlyOverageBudgetUsd: number;
  authMode: "auto" | "pat";
  dataSource: "auto" | "github-api" | "local-estimate";
}

const DEFAULTS: GuardConfig = {
  refreshIntervalMinutes: 15,
  staleAfterMinutes: 120,
  statusBarFormat: "$(pulse) Copilot: ${premiumUsed} req · ${costUsd}",
  monthlyOverageBudgetUsd: 0,
  authMode: "auto",
  dataSource: "auto"
};

/** Reads and clamps user settings so callers never see out-of-range values. */
export function readConfig(): GuardConfig {
  const cfg = vscode.workspace.getConfiguration("aiSpendGuard");
  const authMode = cfg.get<string>("authMode", DEFAULTS.authMode);
  const dataSource = cfg.get<string>("dataSource", DEFAULTS.dataSource);
  return {
    refreshIntervalMinutes: Math.max(1, cfg.get<number>("refreshIntervalMinutes", DEFAULTS.refreshIntervalMinutes)),
    staleAfterMinutes: Math.max(5, cfg.get<number>("staleAfterMinutes", DEFAULTS.staleAfterMinutes)),
    statusBarFormat: cfg.get<string>("statusBarFormat", DEFAULTS.statusBarFormat) || DEFAULTS.statusBarFormat,
    monthlyOverageBudgetUsd: Math.max(0, cfg.get<number>("monthlyOverageBudgetUsd", DEFAULTS.monthlyOverageBudgetUsd)),
    authMode: authMode === "pat" ? "pat" : "auto",
    dataSource:
      dataSource === "github-api" || dataSource === "local-estimate" ? dataSource : "auto"
  };
}

export function onConfigChanged(listener: () => void): vscode.Disposable {
  return vscode.workspace.onDidChangeConfiguration((e) => {
    if (e.affectsConfiguration("aiSpendGuard")) {
      listener();
    }
  });
}

export const configDefaults = DEFAULTS;
