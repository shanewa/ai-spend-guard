/** Shared data contracts for GitHub Copilot usage/billing responses and internal state. */

export interface PremiumRequestUsageItem {
  product: string;
  sku: string;
  model: string;
  unitType: string;
  pricePerUnit: number;
  grossQuantity: number;
  grossAmount: number;
  discountQuantity: number;
  discountAmount: number;
  netQuantity: number;
  netAmount: number;
}

export interface PremiumRequestUsageResponse {
  timePeriod: { year: number; month?: number; day?: number };
  user: string;
  usageItems: PremiumRequestUsageItem[];
}

export interface UsageSummaryItem {
  product: string;
  sku: string;
  unitType: string;
  pricePerUnit: number;
  grossQuantity: number;
  grossAmount: number;
  discountQuantity: number;
  discountAmount: number;
  netQuantity: number;
  netAmount: number;
}

export interface UsageSummaryResponse {
  timePeriod: { year: number; month?: number; day?: number };
  user: string;
  usageItems: UsageSummaryItem[];
}

/** Per-model rollup used for the JSON detail view. */
export interface ModelBreakdown {
  model: string;
  requests: number;
  netAmountUsd: number;
}

/** Assembled shape the status bar and detail view render from. */
export interface SpendSnapshot {
  fetchedAt: string;
  periodYear: number;
  periodMonth: number;
  totalPremiumRequests: number;
  totalNetAmountUsd: number;
  byModel: ModelBreakdown[];
  /** Where this snapshot came from: GitHub's own billing API, or a local on-disk estimate. */
  source: "github-api" | "local-estimate";
}

/**
 * One request-level row read from Copilot Chat's own local traces database.
 * Used only when the GitHub billing API is unavailable for this account
 * (e.g. enterprise-managed accounts) and only ever produces an estimate.
 */
export interface LocalTraceRow {
  timestampMs: number;
  model: string | null;
  inputTokens: number;
  outputTokens: number;
  cachedTokens: number;
  reasoningTokens: number;
  /** Credits reported directly by Copilot Chat for this request, if present (1 credit = $0.01). */
  credits: number | null;
}

export type GuardError =
  | "no_token"
  | "bad_request"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "rate_limited"
  | "network_error"
  | "parse_error";

export type FetchResult =
  | { ok: true; snapshot: SpendSnapshot }
  | { ok: false; error: GuardError; detail?: string };

export type AuthSource = "vscode-session" | "pat" | "none";
