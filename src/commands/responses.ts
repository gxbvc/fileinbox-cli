import { Command } from "commander";
import { apiGet, apiDelete } from "../api.js";
import { success } from "../output.js";

export function registerResponsesCommands(program: Command) {
  const responses = program
    .command("responses")
    .description("Manage page responses/submissions");

  responses
    .command("list")
    .description("List responses for a page")
    .argument("<slug>", "Page slug")
    .option("--since <iso8601>", "Only responses after this timestamp")
    .option("--page <n>", "Page number")
    .option("--per-page <n>", "Results per page (max 100)")
    .action(async (slug, opts) => {
      const params: Record<string, string> = {};
      if (opts.since) params.since = opts.since;
      if (opts.page) params.page = opts.page;
      if (opts.perPage) params.per_page = opts.perPage;
      const result = await apiGet(`/pages/${slug}/responses`, params);
      success(result);
    });

  responses
    .command("get")
    .description("Get a specific response")
    .argument("<slug>", "Page slug")
    .argument("<id>", "Response ID")
    .action(async (slug, id) => {
      const result = await apiGet(`/pages/${slug}/responses/${id}`);
      success(result);
    });

  responses
    .command("delete")
    .description("Delete a response")
    .argument("<slug>", "Page slug")
    .argument("<id>", "Response ID")
    .action(async (slug, id) => {
      await apiDelete(`/pages/${slug}/responses/${id}`);
      success({ deleted: { slug, id } });
    });
}
