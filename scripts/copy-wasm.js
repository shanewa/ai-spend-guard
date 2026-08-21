// Copies the sql.js WASM binary next to the compiled local traces reader so it can be
// located at runtime via `path.join(__dirname, "sql-wasm.wasm")` without bundling.
const fs = require("fs");
const path = require("path");

const src = path.join(__dirname, "..", "node_modules", "sql.js", "dist", "sql-wasm.wasm");
const destDir = path.join(__dirname, "..", "out", "local");
const dest = path.join(destDir, "sql-wasm.wasm");

fs.mkdirSync(destDir, { recursive: true });
fs.copyFileSync(src, dest);
console.log(`Copied ${src} -> ${dest}`);
