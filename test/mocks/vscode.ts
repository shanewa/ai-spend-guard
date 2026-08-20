/** Minimal, test-only stand-in for the 'vscode' module (aliased in vitest.config.mts). */

type ConfigStore = Record<string, unknown>;

let configStore: ConfigStore = {};
let configChangeListeners: Array<() => void> = [];
let sessionResponse: { accessToken: string } | null = null;
let sessionShouldThrow: Error | null = null;
let inputBoxResponse: string | undefined = undefined;

export function __reset(): void {
  configStore = {};
  configChangeListeners = [];
  sessionResponse = null;
  sessionShouldThrow = null;
  inputBoxResponse = undefined;
}

export function __setConfig(values: ConfigStore): void {
  configStore = { ...values };
}

export function __setSession(session: { accessToken: string } | null): void {
  sessionResponse = session;
  sessionShouldThrow = null;
}

export function __setSessionThrows(err: Error): void {
  sessionShouldThrow = err;
}

export function __setInputBoxResponse(value: string | undefined): void {
  inputBoxResponse = value;
}

export const workspace = {
  getConfiguration(section: string) {
    return {
      get<T>(key: string, defaultValue: T): T {
        const full = `${section}.${key}`;
        return (full in configStore ? (configStore[full] as T) : defaultValue);
      }
    };
  },
  onDidChangeConfiguration(listener: () => void) {
    configChangeListeners.push(listener);
    return { dispose() {} };
  }
};

export const authentication = {
  async getSession(_providerId: string, _scopes: string[], _options: { createIfNone: boolean }) {
    if (sessionShouldThrow) throw sessionShouldThrow;
    return sessionResponse;
  }
};

export const window = {
  createOutputChannel(_name: string) {
    return {
      appendLine(_line: string) {},
      show() {},
      dispose() {}
    };
  },
  async showInputBox(_options: unknown) {
    return inputBoxResponse;
  },
  async showInformationMessage(_message: string) {
    return undefined;
  },
  async showWarningMessage(_message: string) {
    return undefined;
  },
  createStatusBarItem(_id: string, _alignment: number, _priority: number) {
    return {
      text: "",
      tooltip: "",
      backgroundColor: undefined,
      command: undefined,
      name: "",
      show() {},
      hide() {},
      dispose() {}
    };
  }
};

export enum StatusBarAlignment {
  Left = 1,
  Right = 2
}

export class ThemeColor {
  constructor(public id: string) {}
}

export const commands = {
  registerCommand(_command: string, _handler: (...args: unknown[]) => unknown) {
    return { dispose() {} };
  }
};
