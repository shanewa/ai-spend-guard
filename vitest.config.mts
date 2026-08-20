import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      vscode: path.resolve(__dirname, "test/mocks/vscode.ts")
    }
  },
  test: {
    globals: false,
    environment: "node",
    include: ["test/unit/**/*.spec.ts"],
    setupFiles: ["./test/setup.ts"],
    testTimeout: 10_000,
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      include: ["src/**/*.ts"],
      exclude: ["src/extension.ts"]
    }
  }
});
