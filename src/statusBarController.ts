import * as vscode from "vscode";
import type { SpendSnapshot } from "./types";
import { formatTemplate } from "./formatTemplate";

const STATUS_BAR_ID = "aiSpendGuard.statusBar";

export class StatusBarController {
  private readonly item: vscode.StatusBarItem;
  private visible = true;

  constructor(commandOnClick: string) {
    this.item = vscode.window.createStatusBarItem(STATUS_BAR_ID, vscode.StatusBarAlignment.Right, 100);
    this.item.command = commandOnClick;
    this.item.name = "AI Spend Guard";
  }

  renderSnapshot(template: string, snapshot: SpendSnapshot): void {
    this.item.text = formatTemplate(template, snapshot);
    this.item.tooltip = this.buildTooltip(snapshot);
    this.item.backgroundColor = undefined;
    if (this.visible) {
      this.item.show();
    }
  }

  renderError(message: string): void {
    this.item.text = "$(warning) Copilot usage unavailable";
    this.item.tooltip = message;
    this.item.backgroundColor = new vscode.ThemeColor("statusBarItem.warningBackground");
    if (this.visible) {
      this.item.show();
    }
  }

  toggleVisibility(): void {
    this.visible = !this.visible;
    if (this.visible) {
      this.item.show();
    } else {
      this.item.hide();
    }
  }

  private buildTooltip(snapshot: SpendSnapshot): string {
    const sourceLabel =
      snapshot.source === "local-estimate"
        ? "Local estimate (Copilot Chat traces DB) — GitHub billing API unavailable"
        : "GitHub billing API";
    const lines = [
      `Period: ${snapshot.periodYear}-${String(snapshot.periodMonth).padStart(2, "0")}`,
      `Source: ${sourceLabel}`,
      `Premium requests used: ${snapshot.totalPremiumRequests}`,
      `Overage spend: $${snapshot.totalNetAmountUsd.toFixed(2)}`,
      "",
      ...snapshot.byModel.map((m) => `  ${m.model}: ${m.requests} req · $${m.netAmountUsd.toFixed(2)}`),
      "",
      `As of ${new Date(snapshot.fetchedAt).toLocaleString()}`
    ];
    return lines.join("\n");
  }

  dispose(): void {
    this.item.dispose();
  }
}
