import * as vscode from "vscode";

/** Timestamped wrapper over an output channel so log lines are easy to correlate. */
export class Logger {
  private readonly channel: vscode.OutputChannel;

  constructor(name: string) {
    this.channel = vscode.window.createOutputChannel(name);
  }

  log(message: string): void {
    const ts = new Date().toISOString();
    this.channel.appendLine(`[${ts}] ${message}`);
  }

  show(): void {
    this.channel.show();
  }

  dispose(): void {
    this.channel.dispose();
  }
}
