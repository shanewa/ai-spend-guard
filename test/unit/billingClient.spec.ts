import { describe, expect, it, vi, afterEach } from "vitest";
import { assembleSnapshot, fetchPremiumRequestUsage } from "../../src/github/billingClient";
import type { PremiumRequestUsageResponse } from "../../src/types";

const sampleResponse: PremiumRequestUsageResponse = {
  timePeriod: { year: 2026, month: 8 },
  user: "octocat",
  usageItems: [
    {
      product: "copilot",
      sku: "copilot_premium_requests",
      model: "gpt-5",
      unitType: "request",
      pricePerUnit: 0.04,
      grossQuantity: 30,
      grossAmount: 1.2,
      discountQuantity: 0,
      discountAmount: 0,
      netQuantity: 30,
      netAmount: 1.2
    },
    {
      product: "copilot",
      sku: "copilot_premium_requests",
      model: "claude-4.5",
      unitType: "request",
      pricePerUnit: 0.04,
      grossQuantity: 12,
      grossAmount: 0.48,
      discountQuantity: 0,
      discountAmount: 0,
      netQuantity: 12,
      netAmount: 0.48
    }
  ]
};

describe("assembleSnapshot", () => {
  it("aggregates totals and groups by model", () => {
    const snapshot = assembleSnapshot(sampleResponse, 2026, 8);
    expect(snapshot.totalPremiumRequests).toBe(42);
    expect(snapshot.totalNetAmountUsd).toBeCloseTo(1.68);
    expect(snapshot.byModel).toHaveLength(2);
    expect(snapshot.byModel[0].model).toBe("gpt-5");
    expect(snapshot.periodYear).toBe(2026);
    expect(snapshot.periodMonth).toBe(8);
  });
});

describe("fetchPremiumRequestUsage", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("returns a snapshot on success", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => sampleResponse
    }) as unknown as typeof fetch;

    const result = await fetchPremiumRequestUsage("octocat", "token", 2026, 8);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.snapshot.totalPremiumRequests).toBe(42);
    }
  });

  it.each([
    [400, "bad_request"],
    [401, "unauthorized"],
    [403, "forbidden"],
    [404, "not_found"],
    [429, "rate_limited"],
    [500, "network_error"]
  ])("maps HTTP %d to %s", async (status, expectedError) => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status,
      text: async () => "error body"
    }) as unknown as typeof fetch;

    const result = await fetchPremiumRequestUsage("octocat", "token", 2026, 8);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe(expectedError);
    }
  });

  it("returns network_error when fetch throws", async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error("boom")) as unknown as typeof fetch;
    const result = await fetchPremiumRequestUsage("octocat", "token", 2026, 8);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe("network_error");
    }
  });

  it("returns parse_error when response body is not valid JSON", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => {
        throw new Error("invalid json");
      }
    }) as unknown as typeof fetch;

    const result = await fetchPremiumRequestUsage("octocat", "token", 2026, 8);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe("parse_error");
    }
  });
});
