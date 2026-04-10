import { Command } from "commander";
import { apiGet, apiDelete } from "../api.js";
import { success } from "../output.js";

export function registerSharesCommands(program: Command) {
  const shares = program
    .command("shares")
    .description("Manage file shares");

  shares
    .command("list")
    .description("List your shares")
    .action(async () => {
      const result = await apiGet("/shares");
      success(result.data || result);
    });

  shares
    .command("get")
    .description("Get share details")
    .argument("<code>", "Share code")
    .action(async (code: string) => {
      const result = await apiGet(`/shares/${code}`);
      success(result.data || result);
    });

  shares
    .command("delete")
    .description("Delete a share")
    .argument("<code>", "Share code")
    .action(async (code: string) => {
      await apiDelete(`/shares/${code}`);
      success({ deleted: code });
    });
}
