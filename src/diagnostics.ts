import type { AuthSource, GuardError } from "./types";
import { resolveLogin } from "./github/billingClient";
import type { Logger } from "./logger";

export interface DiagnosticsReport {
  authSource: AuthSource;
  login: string | null;
  scopes: string | null;
  lastError: GuardError | null;
  lastErrorDetail: string | null;
  lastSuccessfulFetchAt: string | null;
}

/** Builds a self-troubleshooting report; never includes the token itself. */
export async function runDiagnostics(
  token: string | null,
  authSource: AuthSource,
  lastError: GuardError | null,
  lastErrorDetail: string | null,
  lastSuccessfulFetchAt: string | null,
  logger: Logger
): Promise<DiagnosticsReport> {
  let login: string | null = null;
  let scopes: string | null = null;

  if (token) {
    const identity = await resolveLogin(token);
    if (identity) {
      login = identity.login;
      scopes = identity.scopes;
    } else {
      logger.log("Diagnostics: could not resolve GitHub identity with the current token.");
    }
  }

  const report: DiagnosticsReport = {
    authSource,
    login,
    scopes,
    lastError,
    lastErrorDetail,
    lastSuccessfulFetchAt
  };

  logger.log(`Diagnostics report: ${JSON.stringify(report)}`);
  return report;
}
