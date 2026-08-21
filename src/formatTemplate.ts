import type { SpendSnapshot } from "./types";

/** Pure template substitution, kept dependency-free so it's easy to unit test. */
export function formatTemplate(template: string, snapshot: SpendSnapshot): string {
  const planLabel = `${snapshot.periodYear}-${String(snapshot.periodMonth).padStart(2, "0")}`;
  const sourceLabel = snapshot.source === "local-estimate" ? "Local est." : "GitHub";
  return template
    .replace(/\$\{premiumUsed\}/g, String(snapshot.totalPremiumRequests))
    .replace(/\$\{costUsd\}/g, `$${snapshot.totalNetAmountUsd.toFixed(2)}`)
    .replace(/\$\{planLabel\}/g, planLabel)
    .replace(/\$\{asOfDate\}/g, new Date(snapshot.fetchedAt).toLocaleString())
    .replace(/\$\{source\}/g, sourceLabel);
}
