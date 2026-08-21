import * as fs from "node:fs";
import * as path from "node:path";
import * as vscode from "vscode";
import type { Database } from "sql.js";
import type { LocalTraceRow } from "../types";
import type { Logger } from "../logger";

const DB_FILE_NAME = "agent-traces.db";
const NANO_AIU_ATTRIBUTE_KEY = "copilot_chat.copilot_usage_nano_aiu";
const NANO_PER_CREDIT = 1_000_000_000;

/** Copilot Chat's own globalStorage folder sits next to this extension's, regardless of OS or install path. */
export function resolveTracesDbPath(context: vscode.ExtensionContext): string {
  const globalStorageRoot = path.dirname(context.globalStorageUri.fsPath);
  return path.join(globalStorageRoot, "github.copilot-chat", DB_FILE_NAME);
}

export function tracesDbExists(context: vscode.ExtensionContext): boolean {
  try {
    return fs.existsSync(resolveTracesDbPath(context));
  } catch {
    return false;
  }
}

interface RawSpanRow {
  start_time_ms: number | null;
  request_model: string | null;
  response_model: string | null;
  input_tokens: number | null;
  output_tokens: number | null;
  cached_tokens: number | null;
  reasoning_tokens: number | null;
  nano_aiu: number | string | null;
}

function toLocalTraceRow(row: RawSpanRow): LocalTraceRow {
  const nanoAiu = row.nano_aiu === null || row.nano_aiu === undefined ? null : Number(row.nano_aiu);
  return {
    timestampMs: Number(row.start_time_ms ?? 0),
    model: row.response_model ?? row.request_model ?? null,
    inputTokens: Number(row.input_tokens ?? 0),
    outputTokens: Number(row.output_tokens ?? 0),
    cachedTokens: Number(row.cached_tokens ?? 0),
    reasoningTokens: Number(row.reasoning_tokens ?? 0),
    credits: nanoAiu !== null && Number.isFinite(nanoAiu) ? nanoAiu / NANO_PER_CREDIT : null
  };
}

/**
 * Reads request-level rows from Copilot Chat's own local traces database.
 * Requires the VS Code setting `github.copilot.chat.otel.dbSpanExporter.enabled` to be on;
 * returns an empty array (not an error) whenever the database or its rows aren't available,
 * since this is always a best-effort fallback, never the primary data source.
 */
export async function readLocalTraceRows(context: vscode.ExtensionContext, logger: Logger): Promise<LocalTraceRow[]> {
  const dbPath = resolveTracesDbPath(context);
  if (!fs.existsSync(dbPath)) {
    return [];
  }

  let db: Database | undefined;
  try {
    const initSqlJs = (await import("sql.js")).default;
    const wasmPath = path.join(__dirname, "sql-wasm.wasm");
    const SQL = await initSqlJs({ locateFile: () => wasmPath });
    const fileBuffer = fs.readFileSync(dbPath);
    db = new SQL.Database(fileBuffer);

    const stmt = db.prepare(
      `SELECT s.start_time_ms, s.request_model, s.response_model, s.input_tokens, s.output_tokens,
              s.cached_tokens, s.reasoning_tokens, sa.value AS nano_aiu
       FROM spans s
       LEFT JOIN span_attributes sa ON sa.span_id = s.span_id AND sa.key = '${NANO_AIU_ATTRIBUTE_KEY}'
       WHERE (s.input_tokens > 0 OR s.output_tokens > 0 OR s.cached_tokens > 0)
         AND (s.agent_name IS NULL OR s.agent_name != 'GitHub Copilot Chat')
       ORDER BY s.start_time_ms ASC`
    );

    const rows: LocalTraceRow[] = [];
    while (stmt.step()) {
      rows.push(toLocalTraceRow(stmt.getAsObject() as unknown as RawSpanRow));
    }
    stmt.free();
    return rows;
  } catch (err) {
    logger.log(`Local traces DB read failed: ${err instanceof Error ? err.message : String(err)}`);
    return [];
  } finally {
    db?.close();
  }
}
