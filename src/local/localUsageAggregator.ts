import type { LocalTraceRow, ModelBreakdown, SpendSnapshot } from "../types";
import { estimateCostUsd, USD_PER_CREDIT } from "./modelPricing";

/**
 * Aggregates request-level rows read from Copilot Chat's local traces database into the
 * same SpendSnapshot shape the GitHub billing API produces, so the rest of the extension
 * (status bar, tooltip, JSON report) doesn't need to know which source produced the data.
 *
 * This is always an estimate: "premium requests" here is a count of local LLM request
 * rows for the period, and cost prefers Copilot's own reported credits per row and only
 * falls back to token-based pricing when a row has no credits value.
 */
export function aggregateLocalUsage(rows: LocalTraceRow[], year: number, month: number): SpendSnapshot {
  const byModelMap = new Map<string, ModelBreakdown>();
  let totalPremiumRequests = 0;
  let totalNetAmountUsd = 0;

  for (const row of rows) {
    const rowDate = new Date(row.timestampMs);
    if (rowDate.getUTCFullYear() !== year || rowDate.getUTCMonth() + 1 !== month) {
      continue;
    }

    const costUsd =
      row.credits !== null
        ? row.credits * USD_PER_CREDIT
        : estimateCostUsd(row.model, row.inputTokens, row.outputTokens, row.cachedTokens);

    totalPremiumRequests += 1;
    totalNetAmountUsd += costUsd;

    const modelKey = row.model ?? "unknown";
    const existing = byModelMap.get(modelKey);
    if (existing) {
      existing.requests += 1;
      existing.netAmountUsd += costUsd;
    } else {
      byModelMap.set(modelKey, { model: modelKey, requests: 1, netAmountUsd: costUsd });
    }
  }

  return {
    fetchedAt: new Date().toISOString(),
    periodYear: year,
    periodMonth: month,
    totalPremiumRequests,
    totalNetAmountUsd,
    byModel: [...byModelMap.values()].sort((a, b) => b.requests - a.requests),
    source: "local-estimate"
  };
}
