import { Command } from "commander";
import { spawn } from "child_process";
import os from "os";
import readline from "readline";
import {
  getApiUrl,
  getConfigPath,
  saveLogin,
  clearLogin,
} from "../config.js";
import { success, error } from "../output.js";
import { apiGet } from "../api.js";

function openBrowser(url: string): void {
  const [cmd, args] =
    process.platform === "darwin"
      ? ["open", [url]]
      : process.platform === "win32"
        ? ["cmd", ["/c", "start", "", url]]
        : ["xdg-open", [url]];
  try {
    const child = spawn(cmd, args, { stdio: "ignore", detached: true });
    child.on("error", () => {});
    child.unref();
  } catch {
    // The URL is printed too, so a missing browser is fine.
  }
}

function prompt(question: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stderr,
  });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function ping(apiUrl: string, token: string): Promise<any> {
  const res = await fetch(`${apiUrl}/api/v1/ping`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const json: any = await res.json().catch(() => null);
  if (!res.ok) {
    error(json?.error?.message || `HTTP ${res.status}`, json?.error?.code);
  }
  return json?.data ?? json;
}

export function registerAuthCommands(program: Command) {
  const auth = program.command("auth").description("Authentication commands");

  auth
    .command("login")
    .description(
      "Create an API token in the browser, then save it to " + getConfigPath()
    )
    .argument("[token]", "API token (skips the browser)")
    .option("--url <url>", "Fileinbox base URL to save (for development)")
    .option("--no-browser", "Print the token URL instead of opening it")
    .action(async (tokenArg: string | undefined, opts) => {
      const apiUrl = (opts.url || getApiUrl()).replace(/\/$/, "");
      let token = tokenArg;

      if (!token) {
        const label = `Fileinbox CLI on ${os.hostname()}`;
        const url = `${apiUrl}/settings/api_tokens/new?${new URLSearchParams({
          label,
          permission: "write",
        })}`;
        console.error(`Create a token here, then copy it from the table:\n\n  ${url}\n`);
        if (opts.browser) openBrowser(url);
        token = await prompt("Paste your Fileinbox API token: ");
      }
      if (!token) error("No token provided");

      const pong = await ping(apiUrl, token);
      saveLogin(token, opts.url);
      success({
        message: "Token saved",
        config: getConfigPath(),
        api_url: apiUrl,
        ...pong,
      });
    });

  auth
    .command("logout")
    .description("Remove the saved API token")
    .action(() => {
      clearLogin();
      success({ message: "Token removed", config: getConfigPath() });
    });

  auth
    .command("status")
    .description("Check authentication status (GET /ping)")
    .action(async () => {
      const result = await apiGet("/ping");
      success({ api_url: getApiUrl(), config: getConfigPath(), ...result });
    });
}
