# Publishing to the Visual Studio Code Marketplace

This document explains how to publish AI Spend Guard so other users can find and install it from the Visual Studio Code Marketplace.

## Publishing requirements

You need:

- A Microsoft account
- A Visual Studio Marketplace publisher
- An Azure DevOps personal access token (PAT) with Marketplace management permission
- Node.js and npm
- The `@vscode/vsce` package already listed in this project

The publisher ID in `package.json` is currently `shanewang`. The Marketplace publisher ID and the manifest `publisher` value must match exactly.

## 1. Create a Marketplace publisher

1. Open the Visual Studio Marketplace publisher management page:
   <https://marketplace.visualstudio.com/manage>
2. Sign in with your Microsoft account.
3. Create a publisher, or confirm that the existing publisher ID is `shanewang`.
4. Use the same publisher ID in `package.json`:

```json
{
  "publisher": "shanewang"
}
```

The publisher ID is part of the extension's Marketplace identifier. Changing it later creates a different extension identity.

## 2. Create an Azure DevOps publishing token

`vsce` uses an Azure DevOps PAT to upload extensions.

1. Open the Azure DevOps token page:
   <https://dev.azure.com>
2. Open your user settings and create a personal access token.
3. Give it the minimum Marketplace management scope required to publish extensions.
4. Set an appropriate expiration date.
5. Copy the token when it is created.

Do not commit the token, put it in `package.json`, or add it to a script. Store it in a password manager or enter it interactively when `vsce` prompts for it.

## 3. Validate the extension locally

From the project root, use the development instructions for your environment:

```bash
npm ci
npm run compile
npm test
```

Then run the extension manually with `F5` in VS Code. Confirm the status bar, authentication flow, refresh command, usage report, diagnostics, and error handling work as expected. See [TESTING.md](TESTING.md).

## 4. Inspect the VSIX before publishing

Create a local package:

```bash
npm run package
```

Inspect the package contents:

```bash
npx vsce ls
```

Confirm that the package contains the compiled extension, license, README, and icon:

- `out/`
- `LICENSE`
- `README.md`
- `assets/ai-spend-guard_simple_logo.png`

The local VSIX is created at:

```text
dist-vsix/ai-spend-guard.vsix
```

Install this file locally and test it before publishing:

```bash
code --install-extension ./dist-vsix/ai-spend-guard.vsix
```

## 5. Sign in to `vsce`

From the project root:

```bash
npx vsce login shanewang
```

When prompted, enter the Azure DevOps PAT. `vsce` stores the credential in its local credential store; it is not added to the repository.

## 6. Publish the extension

Publish the current version:

```bash
npx vsce publish
```

Or publish a specific version after updating `version` in `package.json`:

```bash
npx vsce publish --packagePath dist-vsix/ai-spend-guard.vsix
```

The version in `package.json` must be greater than the version already published. Marketplace versions are immutable, so publish a new version for every update.

The published extension will be available at a URL similar to:

```text
https://marketplace.visualstudio.com/items?itemName=shanewang.ai-spend-guard
```

Marketplace indexing and availability can take a short amount of time after publishing.

## 7. Release a new version

For each release:

1. Update `version` in `package.json` using semantic versioning.
2. Update [CHANGELOG.md](CHANGELOG.md).
3. Run `npm run compile`.
4. Run `npm test`.
5. Test the extension with `F5`.
6. Run `npx vsce ls` and inspect the package contents.
7. Publish with `npx vsce publish`.
8. Create a Git tag matching the release version, for example `v0.1.1`.

Example version update:

```json
{
  "version": "0.1.1"
}
```

## 8. Unpublish or deprecate

Use the publisher management page to manage an extension after publication. Avoid unpublishing a released version unless necessary, because existing users may depend on it. Prefer publishing a fixed version for normal corrections.

## Security checklist

- Never commit an Azure DevOps PAT.
- Never place a PAT in GitHub Actions logs or command history.
- Use the smallest available token scope.
- Set a short expiration period and rotate the token regularly.
- Review the VSIX contents before upload.
- Confirm that secrets, local files, and test data are excluded from the package.
