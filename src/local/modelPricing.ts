/**
 * Small built-in fallback pricing table used only to estimate cost from token counts
 * when Copilot Chat's local traces database doesn't record a direct credits value for
 * a request. Real GitHub billing (when reachable) is always preferred over this table.
 *
 * Rates are USD per 1,000 tokens and are intentionally approximate — GitHub does not
 * publish official per-token local pricing, so this exists only to keep the local
 * estimate in a roughly sane ballpark until real billing data is available again.
 */
export interface TokenRate {
  inputPer1k: number;
  outputPer1k: number;
  cachedPer1k: number;
}

const FALLBACK_RATE: TokenRate = { inputPer1k: 0.003, outputPer1k: 0.012, cachedPer1k: 0.0006 };

const RATES_BY_MODEL_PREFIX: Array<{ prefix: string; rate: TokenRate }> = [
  { prefix: "gpt-4", rate: { inputPer1k: 0.002, outputPer1k: 0.008, cachedPer1k: 0.0005 } },
  { prefix: "gpt-5", rate: { inputPer1k: 0.0018, outputPer1k: 0.014, cachedPer1k: 0.00018 } },
  { prefix: "claude", rate: { inputPer1k: 0.003, outputPer1k: 0.015, cachedPer1k: 0.0003 } },
  { prefix: "gemini", rate: { inputPer1k: 0.00125, outputPer1k: 0.01, cachedPer1k: 0.000125 } }
];

function rateForModel(model: string | null): TokenRate {
  const normalized = (model ?? "").toLowerCase();
  const match = RATES_BY_MODEL_PREFIX.find((entry) => normalized.startsWith(entry.prefix));
  return match ? match.rate : FALLBACK_RATE;
}

/** Estimates USD cost for one request from its token counts when no direct credit value is available. */
export function estimateCostUsd(model: string | null, inputTokens: number, outputTokens: number, cachedTokens: number): number {
  const rate = rateForModel(model);
  const billableInput = Math.max(0, inputTokens - cachedTokens);
  return (
    (billableInput / 1000) * rate.inputPer1k +
    (outputTokens / 1000) * rate.outputPer1k +
    (cachedTokens / 1000) * rate.cachedPer1k
  );
}

/** USD value of one Copilot Chat "credit" unit, per GitHub's published premium-request pricing convention. */
export const USD_PER_CREDIT = 0.01;
