import { describe, expect, it } from "vitest";
import { getToken, updateTokenInteractive, clearToken } from "../../src/github/authManager";
import { Logger } from "../../src/logger";
import { __setSession, __setSessionThrows, __setInputBoxResponse } from "../mocks/vscode";

function makeFakeContext() {
  const secretStore = new Map<string, string>();
  return {
    secrets: {
      async get(key: string) {
        return secretStore.get(key);
      },
      async store(key: string, value: string) {
        secretStore.set(key, value);
      },
      async delete(key: string) {
        secretStore.delete(key);
      }
    }
  } as unknown as import("vscode").ExtensionContext;
}

const logger = new Logger("test");

describe("getToken", () => {
  it("prefers the VS Code session when authMode is auto", async () => {
    __setSession({ accessToken: "session-token" });
    const context = makeFakeContext();
    const result = await getToken(context, "auto", logger);
    expect(result).toEqual({ token: "session-token", source: "vscode-session" });
  });

  it("falls back to a stored PAT when no session is available", async () => {
    __setSession(null);
    const context = makeFakeContext();
    await context.secrets.store("aiSpendGuard.githubPat", "stored-pat");
    const result = await getToken(context, "auto", logger);
    expect(result).toEqual({ token: "stored-pat", source: "pat" });
  });

  it("falls back to a stored PAT when the session lookup throws", async () => {
    __setSessionThrows(new Error("no provider"));
    const context = makeFakeContext();
    await context.secrets.store("aiSpendGuard.githubPat", "stored-pat");
    const result = await getToken(context, "auto", logger);
    expect(result).toEqual({ token: "stored-pat", source: "pat" });
  });

  it("skips the VS Code session entirely when authMode is pat", async () => {
    __setSession({ accessToken: "session-token" });
    const context = makeFakeContext();
    await context.secrets.store("aiSpendGuard.githubPat", "stored-pat");
    const result = await getToken(context, "pat", logger);
    expect(result).toEqual({ token: "stored-pat", source: "pat" });
  });

  it("returns null when neither a session nor a PAT is available", async () => {
    __setSession(null);
    const context = makeFakeContext();
    const result = await getToken(context, "auto", logger);
    expect(result).toBeNull();
  });
});

describe("updateTokenInteractive", () => {
  it("uses the VS Code session when sign-in succeeds", async () => {
    __setSession({ accessToken: "session-token" });
    const context = makeFakeContext();
    const result = await updateTokenInteractive(context, "auto", logger);
    expect(result).toEqual({ token: "session-token", source: "vscode-session" });
  });

  it("falls back to a PAT prompt and stores the result", async () => {
    __setSessionThrows(new Error("no provider"));
    __setInputBoxResponse("  new-pat  ");
    const context = makeFakeContext();
    const result = await updateTokenInteractive(context, "auto", logger);
    expect(result).toEqual({ token: "new-pat", source: "pat" });
    expect(await context.secrets.get("aiSpendGuard.githubPat")).toBe("new-pat");
  });

  it("returns null when the PAT prompt is cancelled", async () => {
    __setSession(null);
    __setInputBoxResponse(undefined);
    const context = makeFakeContext();
    const result = await updateTokenInteractive(context, "auto", logger);
    expect(result).toBeNull();
  });
});

describe("clearToken", () => {
  it("removes the stored PAT", async () => {
    const context = makeFakeContext();
    await context.secrets.store("aiSpendGuard.githubPat", "stored-pat");
    await clearToken(context, logger);
    expect(await context.secrets.get("aiSpendGuard.githubPat")).toBeUndefined();
  });
});
