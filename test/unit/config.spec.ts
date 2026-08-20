import { describe, expect, it } from "vitest";
import { readConfig, configDefaults } from "../../src/config";
import { __setConfig } from "../mocks/vscode";

describe("readConfig", () => {
  it("returns defaults when nothing is configured", () => {
    const config = readConfig();
    expect(config).toEqual(configDefaults);
  });

  it("clamps refreshIntervalMinutes to a minimum of 1", () => {
    __setConfig({ "aiSpendGuard.refreshIntervalMinutes": 0 });
    expect(readConfig().refreshIntervalMinutes).toBe(1);
  });

  it("clamps staleAfterMinutes to a minimum of 5", () => {
    __setConfig({ "aiSpendGuard.staleAfterMinutes": 1 });
    expect(readConfig().staleAfterMinutes).toBe(5);
  });

  it("clamps monthlyOverageBudgetUsd to a minimum of 0", () => {
    __setConfig({ "aiSpendGuard.monthlyOverageBudgetUsd": -5 });
    expect(readConfig().monthlyOverageBudgetUsd).toBe(0);
  });

  it("falls back to 'auto' for an invalid authMode", () => {
    __setConfig({ "aiSpendGuard.authMode": "bogus" });
    expect(readConfig().authMode).toBe("auto");
  });

  it("accepts 'pat' as an authMode", () => {
    __setConfig({ "aiSpendGuard.authMode": "pat" });
    expect(readConfig().authMode).toBe("pat");
  });

  it("falls back to the default template when statusBarFormat is empty", () => {
    __setConfig({ "aiSpendGuard.statusBarFormat": "" });
    expect(readConfig().statusBarFormat).toBe(configDefaults.statusBarFormat);
  });
});
