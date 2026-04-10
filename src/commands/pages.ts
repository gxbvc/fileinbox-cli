import { Command } from "commander";
import { apiGet, apiPost, apiPatch, apiDelete } from "../api.js";
import { success } from "../output.js";

export function registerPagesCommands(program: Command) {
  const pages = program.command("pages").description("Manage upload pages");

  pages
    .command("list")
    .description("List all pages")
    .option("--page <n>", "Page number")
    .option("--per-page <n>", "Results per page (max 100)")
    .action(async (opts) => {
      const params: Record<string, string> = {};
      if (opts.page) params.page = opts.page;
      if (opts.perPage) params.per_page = opts.perPage;
      const result = await apiGet("/pages", params);
      success(result);
    });

  pages
    .command("get")
    .description("Get a page by slug")
    .argument("<slug>", "Page slug")
    .action(async (slug) => {
      const result = await apiGet(`/pages/${slug}`);
      success(result);
    });

  pages
    .command("create")
    .description("Create a new page")
    .requiredOption("--slug <slug>", "URL slug")
    .option("--title <title>", "Page title")
    .option("--api-submissions", "Enable API submissions")
    .option("--access-code <code>", "Require access code")
    .action(async (opts) => {
      const page: Record<string, any> = { slug: opts.slug };
      if (opts.title) page.title = opts.title;
      if (opts.apiSubmissions) page.api_submissions_enabled = true;
      if (opts.accessCode) page.access_code = opts.accessCode;
      const result = await apiPost("/pages", { page });
      success(result);
    });

  pages
    .command("update")
    .description("Update a page")
    .argument("<slug>", "Page slug")
    .option("--title <title>", "Page title")
    .option("--api-submissions", "Enable API submissions")
    .option("--no-api-submissions", "Disable API submissions")
    .option("--access-code <code>", "Set access code")
    .action(async (slug, opts) => {
      const page: Record<string, any> = {};
      if (opts.title) page.title = opts.title;
      if (opts.apiSubmissions === true) page.api_submissions_enabled = true;
      if (opts.apiSubmissions === false) page.api_submissions_enabled = false;
      if (opts.accessCode) page.access_code = opts.accessCode;
      const result = await apiPatch(`/pages/${slug}`, { page });
      success(result);
    });

  pages
    .command("delete")
    .description("Delete a page")
    .argument("<slug>", "Page slug")
    .action(async (slug) => {
      await apiDelete(`/pages/${slug}`);
      success({ deleted: slug });
    });
}
