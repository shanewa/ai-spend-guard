#!/usr/bin/env node
/**
 * Standalone sanity check for a GitHub PAT against the Copilot billing endpoints,
 * useful when debugging outside the extension host. Never prints the token itself.
 *
 * Usage: node scripts/verify-billing-access.cjs [--token <pat>]
 * Falls back to the GITHUB_TOKEN environment variable if --token is omitted.
 */
"use strict";

const https = require("node:https");

function parseArgs(argv) {
  const args = { token: process.env.GITHUB_TOKEN };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--token" && argv[i + 1]) {
      args.token = argv[i + 1];
      i++;
    }
  }
  return args;
}

function request(path, token) {
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: "api.github.com",
        path,
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
          "User-Agent": "ai-spend-guard-verify-script"
        }
      },
      (res) => {
        let body = "";
        res.on("data", (chunk) => (body += chunk));
        res.on("end", () => resolve({ status: res.statusCode, body }));
      }
    );
    req.on("error", reject);
    req.end();
  });
}

async function main() {
  const { token } = parseArgs(process.argv.slice(2));
  if (!token) {
    console.error("No token provided. Pass --token <pat> or set GITHUB_TOKEN.");
    process.exitCode = 1;
    return;
  }

  const identity = await request("/user", token);
  if (identity.status !== 200) {
    console.error(`Could not resolve identity (HTTP ${identity.status}). Check the token's validity/permissions.`);
    process.exitCode = 1;
    return;
  }
  const login = JSON.parse(identity.body).login;
  console.log(`Resolved GitHub login: ${login}`);

  const now = new Date();
  const usage = await request(
    `/users/${encodeURIComponent(login)}/settings/billing/premium_request/usage?year=${now.getUTCFullYear()}&month=${now.getUTCMonth() + 1}`,
    token
  );
  console.log(`Premium request usage endpoint returned HTTP ${usage.status}`);
  if (usage.status === 200) {
    console.log(usage.body);
  } else {
    console.log("Response body:", usage.body);
  }
}

main().catch((err) => {
  console.error("Unexpected error:", err.message);
  process.exitCode = 1;
});
