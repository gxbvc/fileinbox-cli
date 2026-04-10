import { Command } from "commander";
import { setPretty } from "./output.js";
import { registerAuthCommands } from "./commands/auth.js";
import { registerPagesCommands } from "./commands/pages.js";
import { registerResponsesCommands } from "./commands/responses.js";
import { registerDownloadCommands } from "./commands/download.js";
import { registerSubmitCommand } from "./commands/submit.js";
import { registerSendCommand } from "./commands/send.js";
import { registerSharesCommands } from "./commands/shares.js";

const program = new Command();

program
  .name("fileinbox")
  .description("CLI for the Fileinbox API")
  .version("0.1.0")
  .option("--pretty", "Pretty-print JSON output")
  .hook("preAction", (thisCommand) => {
    const opts = thisCommand.opts();
    if (opts.pretty) setPretty(true);
  });

registerAuthCommands(program);
registerPagesCommands(program);
registerResponsesCommands(program);
registerDownloadCommands(program);
registerSubmitCommand(program);
registerSendCommand(program);
registerSharesCommands(program);

program.parseAsync(process.argv).catch((err) => {
  console.error(JSON.stringify({ ok: false, error: String(err) }));
  process.exit(1);
});
