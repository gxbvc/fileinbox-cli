import os from "os";
import path from "path";
import fs from "fs";

// Config lives in ~/.config/fileinbox/config.json (or $XDG_CONFIG_HOME/fileinbox).
// FILEINBOX_API_TOKEN and FILEINBOX_API_URL override it.

const DEFAULT_API_URL = "https://fileinbox.com";

interface Config {
  api_token?: string;
  api_url?: string;
}

export function getConfigPath(): string {
  const base =
    process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config");
  return path.join(base, "fileinbox", "config.json");
}

function readConfig(): Config {
  try {
    return JSON.parse(fs.readFileSync(getConfigPath(), "utf-8"));
  } catch {
    return {};
  }
}

function writeConfig(config: Config): void {
  const configPath = getConfigPath();
  fs.mkdirSync(path.dirname(configPath), { recursive: true, mode: 0o700 });
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2) + "\n", {
    mode: 0o600,
  });
}

export function hasToken(): boolean {
  return Boolean(process.env.FILEINBOX_API_TOKEN || readConfig().api_token);
}

export function getToken(): string {
  const token = process.env.FILEINBOX_API_TOKEN || readConfig().api_token;
  if (!token) {
    throw new Error(
      "No API token. Run `fileinbox auth login` or set FILEINBOX_API_TOKEN."
    );
  }
  return token;
}

export function getApiUrl(): string {
  return (
    process.env.FILEINBOX_API_URL ||
    readConfig().api_url ||
    DEFAULT_API_URL
  ).replace(/\/$/, "");
}

export function saveLogin(token: string, apiUrl?: string): void {
  const config = readConfig();
  config.api_token = token;
  if (apiUrl) config.api_url = apiUrl.replace(/\/$/, "");
  writeConfig(config);
}

export function clearLogin(): void {
  const config = readConfig();
  delete config.api_token;
  writeConfig(config);
}
