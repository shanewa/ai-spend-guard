#!/usr/bin/env bash
set -euo pipefail
cd /mnt/c/Users/shanewa/WORK/SBC/code/TokenTracker
grep -n "function resolveCopilotSessionStorePaths\|function resolveCopilotAppDbPaths\|function parseCopilotSessionStoreIncremental\|function parseCopilotAppDbIncremental\|function parseCopilotIncremental\|function normalizeCopilotSessionStoreUsage\|function getCopilotSqliteFingerprint\|function coalesceCopilotDbStatesByIdentity\|COPILOT_OTEL_FILE_EXPORTER_PATH\|.copilot/session-store.db\|copilot-auth" src/lib/rollout.js
