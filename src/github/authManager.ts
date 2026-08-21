import * as vscode from "vscode";
import type { AuthSource } from "../types";
import type { Logger } from "../logger";

const SECRET_KEY = "aiSpendGuard.githubPat";
const GITHUB_SCOPES = ["read:user"];

export interface ResolvedToken {
  token: string;
  source: AuthSource;
}

/** Resolves a GitHub token: VS Code's built-in login first (unless authMode is "pat"), then a stored PAT. */
export async function getToken(
  context: vscode.ExtensionContext,
  authMode: "auto" | "pat",
  logger: Logger
): Promise<ResolvedToken | null> {
  if (authMode === "auto") {
    try {
      const session = await vscode.authentication.getSession("github", GITHUB_SCOPES, { createIfNone: false });
      if (session) {
        return { token: session.accessToken, source: "vscode-session" };
      }
    } catch (err) {
      logger.log(`VS Code GitHub session lookup failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  const stored = await context.secrets.get(SECRET_KEY);
  if (stored) {
    return { token: stored, source: "pat" };
  }

  return null;
}

/** Prompts the user to (re)authenticate, trying the built-in GitHub login before falling back to a PAT. */
export async function updateTokenInteractive(
  context: vscode.ExtensionContext,
  authMode: "auto" | "pat",
  logger: Logger
): Promise<ResolvedToken | null> {
  if (authMode === "auto") {
    try {
      const session = await vscode.authentication.getSession("github", GITHUB_SCOPES, { createIfNone: true });
      if (session) {
        logger.log("Signed in via VS Code's built-in GitHub authentication.");
        return { token: session.accessToken, source: "vscode-session" };
      }
    } catch (err) {
      logger.log(`Built-in GitHub sign-in unavailable, falling back to a personal access token: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  const pat = await vscode.window.showInputBox({
    title: "AI Spend Guard: GitHub Personal Access Token",
    prompt: "Paste a GitHub fine-grained PAT with Account permissions > Plan: Read-only. Create one at https://github.com/settings/personal-access-tokens",
    password: true,
    ignoreFocusOut: true,
    validateInput: (value) => (value.trim().length === 0 ? "Token cannot be empty." : undefined)
  });

  if (!pat) {
    return null;
  }

  await context.secrets.store(SECRET_KEY, pat.trim());
  logger.log("Stored a personal access token in SecretStorage.");
  return { token: pat.trim(), source: "pat" };
}

export async function clearToken(context: vscode.ExtensionContext, logger: Logger): Promise<void> {
  await context.secrets.delete(SECRET_KEY);
  logger.log("Cleared the stored personal access token.");
}
