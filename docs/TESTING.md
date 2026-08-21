# Testing

This document explains how to validate the extension's automated behavior and its runtime behavior inside VS Code.

Environment setup, compilation, WSL2 dependencies, and VSIX packaging are documented in [DEVELOPMENT.md](DEVELOPMENT.md).

## 1. Run the automated test suite

After installing dependencies as described in [DEVELOPMENT.md](DEVELOPMENT.md), run:

```bash
npm test
```

For a complete build and test check from WSL2:

```bash
npm run compile && npm test
```

The test suite covers the extension's configuration, formatter logic, billing parsing, and authentication behavior.

## 2. Launch the extension in a development host

The fastest way to test the extension manually is to launch it directly from VS Code:

1. Open the project in VS Code.
2. Press `F5`.
3. A new Extension Development Host window opens.
4. In that window, open the Command Palette with `Ctrl+Shift+P`.
5. Run:
   - `AI Spend Guard: Set/Update GitHub Access`
   - `AI Spend Guard: Refresh Usage Now`

This is the recommended workflow for validating the extension while developing it.

## 3. First-time usage in the extension host

After the extension loads, the status bar should appear and begin polling for usage data.

If the extension cannot resolve a valid GitHub session automatically, run:

- `AI Spend Guard: Set/Update GitHub Access`

If you need to use a token instead of the built-in GitHub login, set
`aiSpendGuard.authMode` to `pat` in VS Code settings. Then provide a fine-grained GitHub PAT
with **Account permissions > Plan: Read-only**. Create one at
<https://github.com/settings/personal-access-tokens>.

## 4. Common commands

- `AI Spend Guard: Refresh Usage Now` - fetch usage immediately
- `AI Spend Guard: Show Usage Report (JSON)` - open the last captured usage payload
- `AI Spend Guard: Toggle Status Bar Item` - hide or show the status bar widget
- `AI Spend Guard: Show Output Log` - open the extension log
- `AI Spend Guard: Run Diagnostics` - display troubleshooting information
- `AI Spend Guard: Sign Out / Clear Stored Token` - remove the stored token

## 5. Troubleshooting

If the extension does not show data:

- Confirm the GitHub account has access to Copilot billing data.
- Re-run `AI Spend Guard: Set/Update GitHub Access`.
- Check the extension log with `AI Spend Guard: Show Output Log`.
- Run `AI Spend Guard: Run Diagnostics` to inspect the current auth mode, token state, and recent error messages.

## Recommended validation flow

For daily development:

```bash
npm test
```

Then test the actual extension behavior in a fresh Extension Development Host window with `F5`.
