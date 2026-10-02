import { Command } from "commander";
import { createRequire } from "module";
import { setPretty } from "./output.js";
import { registerAuthCommands } from "./commands/auth.js";
import { registerPagesCommands } from "./commands/pages.js";
import { registerResponsesCommands } from "./commands/responses.js";
import { registerDownloadCommands } from "./commands/download.js";
import { registerSubmitCommand } from "./commands/submit.js";
import { registerSendCommand } from "./commands/send.js";
import { registerSharesCommands } from "./commands/shares.js";

const { version } = createRequire(import.meta.url)("../package.json");

const program = new Command();

program
  .name("fileinbox")
  .description("CLI for the Fileinbox API")
  .version(version)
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
