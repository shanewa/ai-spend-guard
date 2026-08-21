import { describe, expect, it } from "vitest";
import { formatTemplate } from "../../src/formatTemplate";
import type { SpendSnapshot } from "../../src/types";

function makeSnapshot(overrides: Partial<SpendSnapshot> = {}): SpendSnapshot {
  return {
    fetchedAt: "2026-08-20T12:00:00.000Z",
    periodYear: 2026,
    periodMonth: 8,
    totalPremiumRequests: 42,
    totalNetAmountUsd: 3.5,
    byModel: [{ model: "gpt-5", requests: 42, netAmountUsd: 3.5 }],
    source: "github-api",
    ...overrides
  };
}

describe("formatTemplate", () => {
  it("substitutes premiumUsed and costUsd", () => {
    const result = formatTemplate("Copilot: ${premiumUsed} req · ${costUsd}", makeSnapshot());
    expect(result).toBe("Copilot: 42 req · $3.50");
  });

  it("substitutes planLabel with zero-padded month", () => {
    const result = formatTemplate("${planLabel}", makeSnapshot({ periodMonth: 3 }));
    expect(result).toBe("2026-03");
  });

  it("substitutes asOfDate", () => {
    const result = formatTemplate("${asOfDate}", makeSnapshot());
    expect(result).toContain("2026");
  });

  it("leaves unknown placeholders untouched", () => {
    const result = formatTemplate("${unknownVar}", makeSnapshot());
    expect(result).toBe("${unknownVar}");
  });

  it("substitutes source as GitHub for github-api snapshots", () => {
    const result = formatTemplate("${source}", makeSnapshot({ source: "github-api" }));
    expect(result).toBe("GitHub");
  });

  it("substitutes source as Local est. for local-estimate snapshots", () => {
    const result = formatTemplate("${source}", makeSnapshot({ source: "local-estimate" }));
    expect(result).toBe("Local est.");
  });
});
