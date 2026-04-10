import { Command } from "commander";
import readline from "readline";
import { getApiUrl, writeTokenToEnv } from "../config.js";
import { success, error } from "../output.js";
import { apiGet } from "../api.js";

export function registerAuthCommands(program: Command) {
  const auth = program.command("auth").description("Authentication commands");

  auth
    .command("login")
    .description("Save API token to .env")
    .argument("[token]", "API token (prompted if omitted)")
    .action(async (tokenArg?: string) => {
      let token = tokenArg;
      if (!token) {
        const rl = readline.createInterface({
          input: process.stdin,
          output: process.stderr,
        });
        token = await new Promise<string>((resolve) => {
          rl.question("Enter your Fileinbox API token: ", (answer) => {
            rl.close();
            resolve(answer.trim());
          });
        });
      }
      if (!token) error("No token provided");
      writeTokenToEnv(token);
      success({ message: "Token saved", api_url: getApiUrl() });
    });

  auth
    .command("status")
    .description("Check authentication status (GET /ping)")
    .action(async () => {
      const result = await apiGet("/ping");
      success(result);
    });
}
