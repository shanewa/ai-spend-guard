# Local Testing and VS Code Installation

This document explains how to validate the extension locally and install it in the current VS Code instance.

## Prerequisites

- Node.js 18 or newer
- npm
- VS Code
- A GitHub account with access to Copilot billing data

## WSL2 testing

The project can be tested from WSL2. Open an Ubuntu WSL2 terminal and use the Linux path
for the project:

```bash
cd /mnt/c/Users/shanewa/WORK/SBC/code/ai-spend-guard
```

Install dependencies and run the checks from WSL2:

```bash
npm install
npm run compile
npm test
```

For a single validation command:

```bash
npm run compile && npm test
```

Keep Windows and WSL2 dependencies separate when possible. A `node_modules` directory
installed by Windows may not contain Linux-specific optional packages required by tools such
as Rollup. If WSL2 reports a missing Linux optional dependency, remove only the generated
dependency directory and reinstall it from WSL2:

```bash
rm -rf node_modules
npm install
```

The source files are configured to use LF line endings through `.gitattributes`, the local
Git configuration, and `.editorconfig`.

## 1. Install dependencies

From the project root:

```bash
npm install
```

On Windows PowerShell:

```powershell
cd C:\Users\shanewa\WORK\SBC\Code\ai-spend-guard
npm install
```

## 2. Run the local test suite

Run the following commands:

```bash
npm run compile
npm test
```

If you want to check both build and test output in one step:

```bash
npm run compile && npm test
```

The test suite covers the extension's validators, formatter logic, billing parsing, and auth-related behavior.

## 3. Launch the extension in a development host

The fastest way to test the extension is to launch it directly from VS Code:

1. Open the project in VS Code.
2. Press `F5`.
3. A new Extension Development Host window opens.
4. In that new window, open the Command Palette with `Ctrl+Shift+P`.
5. Run:
   - `AI Spend Guard: Set/Update GitHub Access`
   - `AI Spend Guard: Refresh Usage Now`

This is the recommended workflow while iterating on the extension.

## 4. Install the packaged extension into VS Code

Create the packaged extension artifact:

```bash
npm run package
```

This produces a VSIX file in:

```text
dist-vsix/ai-spend-guard.vsix
```

Then install it in your current VS Code environment using one of the following methods:

### Option A: Install from the command line

```powershell
code --install-extension .\dist-vsix\ai-spend-guard.vsix
```

If `code` does not exist in PATH, run this once in VS Code:

- Command Palette → `Shell Command: Install 'code' command in PATH`

### Option B: Install from VS Code UI

1. Open the Extensions panel.
2. Open the overflow menu in the top-right corner.
3. Choose `Install from VSIX...`.
4. Select `dist-vsix/ai-spend-guard.vsix`.

## 5. First-time usage in the extension host

After the extension loads, the status bar should appear and begin polling for usage data.

If the extension cannot resolve a valid GitHub session automatically, run:

- `AI Spend Guard: Set/Update GitHub Access`

Then provide a GitHub personal access token with the appropriate read access to Copilot billing data.

## 6. Common commands

- `AI Spend Guard: Refresh Usage Now` — fetch usage immediately
- `AI Spend Guard: Show Usage Report (JSON)` — open the last captured usage payload
- `AI Spend Guard: Toggle Status Bar Item` — hide or show the status bar widget
- `AI Spend Guard: Show Output Log` — open the extension log
- `AI Spend Guard: Run Diagnostics` — display troubleshooting information
- `AI Spend Guard: Sign Out / Clear Stored Token` — remove the stored token

## 7. Troubleshooting

If the extension does not show data:

- Confirm the GitHub account has access to Copilot billing data.
- Re-run `AI Spend Guard: Set/Update GitHub Access`.
- Check the extension log with `AI Spend Guard: Show Output Log`.
- Run `AI Spend Guard: Run Diagnostics` to inspect the current auth mode, token state, and recent error messages.

## 8. Recommended validation flow

For daily development, the standard flow is:

```bash
npm install
npm run compile
npm test
```

Then test the actual extension behavior in a fresh Extension Development Host window with `F5`.
