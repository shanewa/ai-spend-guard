# Development and Build

This document covers local environment setup, WSL2 development, compilation, and VSIX packaging.

## Prerequisites

- Node.js 18 or newer
- npm
- VS Code
- A GitHub account with access to Copilot billing data

## WSL2 setup

Open an Ubuntu WSL2 terminal and use the Linux path for the project:

```bash
cd /mnt/c/Users/shanewa/WORK/SBC/code/ai-spend-guard
```

Install dependencies and build the extension:

```bash
npm ci
npm run compile
```

Keep Windows and WSL2 dependencies separate when possible. A `node_modules` directory
installed by Windows may not contain Linux-specific optional packages required by tools such
as Rollup. If WSL2 reports a missing Linux optional dependency, remove only the generated
dependency directory and reinstall it from WSL2:

```bash
rm -rf node_modules
npm ci
```

Do not remove `package-lock.json`.

## Line endings

The repository uses LF line endings through `.gitattributes`, the local Git configuration,
and `.editorconfig`.

## Packaging a VSIX

Create the packaged extension artifact:

```bash
npm run package
```

This produces:

```text
dist-vsix/ai-spend-guard.vsix
```

Install it from a WSL2 terminal using the VS Code CLI:

```bash
code --install-extension ./dist-vsix/ai-spend-guard.vsix
```

If `code` is not available in WSL2, install the VS Code Shell Command from the Command Palette
or install the VSIX through the VS Code Extensions panel:

1. Open the Extensions panel.
2. Open the overflow menu in the top-right corner.
3. Choose `Install from VSIX...`.
4. Select `dist-vsix/ai-spend-guard.vsix`.

For functional tests and Extension Development Host instructions, see [TESTING.md](TESTING.md).
