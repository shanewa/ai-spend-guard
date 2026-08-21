#!/usr/bin/env bash
set -euo pipefail
cd /mnt/c/Users/shanewa/WORK/SBC/code/TokenTracker
grep -rl "resolveCopilotSessionStorePaths" src || true
echo "---"
grep -rl "session-store.db" src || true
echo "---"
grep -rl "resolveCopilotAppDbPaths" src || true
