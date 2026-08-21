import { describe, expect, it } from "vitest";
import { aggregateLocalUsage } from "../../src/local/localUsageAggregator";
import type { LocalTraceRow } from "../../src/types";

function row(overrides: Partial<LocalTraceRow> = {}): LocalTraceRow {
  return {
    timestampMs: Date.UTC(2026, 7, 15, 12, 0, 0),
    model: "gpt-5",
    inputTokens: 1000,
    outputTokens: 500,
    cachedTokens: 0,
    reasoningTokens: 0,
    credits: null,
    ...overrides
  };
}

describe("aggregateLocalUsage", () => {
  it("counts one premium request per row and sums cost", () => {
    const snapshot = aggregateLocalUsage([row({ credits: 2 }), row({ credits: 3 })], 2026, 8);
    expect(snapshot.totalPremiumRequests).toBe(2);
    expect(snapshot.totalNetAmountUsd).toBeCloseTo(0.05);
    expect(snapshot.source).toBe("local-estimate");
  });

  it("prefers reported credits over token-based estimation", () => {
    const snapshot = aggregateLocalUsage([row({ credits: 10, inputTokens: 999999 })], 2026, 8);
    expect(snapshot.totalNetAmountUsd).toBeCloseTo(0.1);
  });

  it("falls back to token-based estimation when credits are missing", () => {
    const snapshot = aggregateLocalUsage([row({ credits: null, model: "gpt-4.1", inputTokens: 1000, outputTokens: 1000 })], 2026, 8);
    expect(snapshot.totalNetAmountUsd).toBeGreaterThan(0);
  });

  it("excludes rows outside the requested year/month", () => {
    const outsidePeriod = row({ timestampMs: Date.UTC(2026, 6, 15, 12, 0, 0), credits: 5 });
    const snapshot = aggregateLocalUsage([outsidePeriod], 2026, 8);
    expect(snapshot.totalPremiumRequests).toBe(0);
    expect(snapshot.totalNetAmountUsd).toBe(0);
  });

  it("groups by model", () => {
    const snapshot = aggregateLocalUsage(
      [row({ model: "gpt-5", credits: 1 }), row({ model: "gpt-5", credits: 1 }), row({ model: "claude-sonnet-4.5", credits: 2 })],
      2026,
      8
    );
    expect(snapshot.byModel).toHaveLength(2);
    const gpt5 = snapshot.byModel.find((m) => m.model === "gpt-5");
    expect(gpt5?.requests).toBe(2);
    expect(gpt5?.netAmountUsd).toBeCloseTo(0.02);
  });

  it("labels rows with a missing model as unknown", () => {
    const snapshot = aggregateLocalUsage([row({ model: null, credits: 1 })], 2026, 8);
    expect(snapshot.byModel[0].model).toBe("unknown");
  });
});
