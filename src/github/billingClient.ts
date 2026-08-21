import type {
  FetchResult,
  GuardError,
  ModelBreakdown,
  PremiumRequestUsageResponse,
  SpendSnapshot
} from "../types";

const API_BASE = "https://api.github.com";

function statusToError(status: number): GuardError {
  if (status === 400) return "bad_request";
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 429) return "rate_limited";
  return "network_error";
}

async function getJson<T>(path: string, token: string): Promise<{ ok: true; body: T } | { ok: false; error: GuardError; detail?: string }> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "ai-spend-guard-vscode-extension"
      }
    });
  } catch (err) {
    return { ok: false, error: "network_error", detail: err instanceof Error ? err.message : String(err) };
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    return { ok: false, error: statusToError(response.status), detail };
  }

  try {
    const body = (await response.json()) as T;
    return { ok: true, body };
  } catch (err) {
    return { ok: false, error: "parse_error", detail: err instanceof Error ? err.message : String(err) };
  }
}

/** Resolves the authenticated GitHub login; used for diagnostics, never logs the token. */
export async function resolveLogin(token: string): Promise<{ login: string; scopes: string } | null> {
  const response = await fetch(`${API_BASE}/user`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "ai-spend-guard-vscode-extension"
    }
  }).catch(() => null);
  if (!response || !response.ok) return null;
  const body = (await response.json()) as { login: string };
  const scopes = response.headers.get("x-oauth-scopes") ?? "";
  return { login: body.login, scopes };
}

/** Fetches this month's premium request usage and assembles it into a SpendSnapshot. */
export async function fetchPremiumRequestUsage(username: string, token: string, year: number, month: number): Promise<FetchResult> {
  const path = `/users/${encodeURIComponent(username)}/settings/billing/premium_request/usage?year=${year}&month=${month}`;
  const result = await getJson<PremiumRequestUsageResponse>(path, token);
  if (!result.ok) {
    return { ok: false, error: result.error, detail: result.detail };
  }
  return { ok: true, snapshot: assembleSnapshot(result.body, year, month) };
}

export function assembleSnapshot(response: PremiumRequestUsageResponse, year: number, month: number): SpendSnapshot {
  const byModelMap = new Map<string, ModelBreakdown>();
  let totalPremiumRequests = 0;
  let totalNetAmountUsd = 0;

  for (const item of response.usageItems) {
    totalPremiumRequests += item.netQuantity;
    totalNetAmountUsd += item.netAmount;

    const existing = byModelMap.get(item.model);
    if (existing) {
      existing.requests += item.netQuantity;
      existing.netAmountUsd += item.netAmount;
    } else {
      byModelMap.set(item.model, { model: item.model, requests: item.netQuantity, netAmountUsd: item.netAmount });
    }
  }

  return {
    fetchedAt: new Date().toISOString(),
    periodYear: year,
    periodMonth: month,
    totalPremiumRequests,
    totalNetAmountUsd,
    byModel: [...byModelMap.values()].sort((a, b) => b.requests - a.requests),
    source: "github-api"
  };
}
