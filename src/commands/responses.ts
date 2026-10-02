import { Command } from "commander";
import path from "path";
import { apiGet, apiDelete } from "../api.js";
import { success } from "../output.js";
import { downloadResponseFiles } from "./download.js";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// All responses at or after `since`, oldest first.
async function responsesSince(slug: string, since?: string): Promise<any[]> {
  const all: any[] = [];
  for (let page = 1; ; page++) {
    const params: Record<string, string> = {
      page: String(page),
      per_page: "100",
    };
    if (since) params.since = since;
    const result = await apiGet(`/pages/${slug}/responses`, params);
    all.push(...result.data);
    if (page * result.meta.per_page >= result.meta.total) break;
  }
  return all.reverse();
}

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
    .command("watch")
    .description(
      "Wait for new responses and print each one as a JSON line (Ctrl-C to stop)"
    )
    .argument("<slug>", "Page slug")
    .option("--since <iso8601>", "Also report responses after this time")
    .option("--interval <seconds>", "Seconds between checks (min 5)", "30")
    .option("-o, --output <dir>", "Download files to <dir>/<responseId>/")
    .option("--count <n>", "Exit after this many new responses")
    .action(async (slug, opts) => {
      const intervalMs = Math.max(5, Number(opts.interval) || 30) * 1000;
      const limit = opts.count ? Number(opts.count) : Infinity;
      const seen = new Set<number>();
      let since: string | undefined = opts.since;

      if (!since) {
        // Start after the newest response, using the server's clock.
        const latest = await apiGet(`/pages/${slug}/responses`, { per_page: "1" });
        if (latest.data[0]) {
          since = latest.data[0].created_at;
          seen.add(latest.data[0].id);
        }
      }
      console.error(
        `Watching ${slug} for new responses every ${intervalMs / 1000}s...`
      );

      let found = 0;
      while (found < limit) {
        let fresh: any[] = [];
        try {
          fresh = (await responsesSince(slug, since)).filter(
            (r) => !seen.has(r.id)
          );
        } catch (err) {
          // Network errors: try again next time. API errors exit in apiGet.
          console.error(`Check failed, will retry: ${err}`);
        }

        for (const response of fresh) {
          seen.add(response.id);
          since = response.created_at;
          const downloaded = opts.output
            ? await downloadResponseFiles(
                slug,
                response,
                path.join(opts.output, String(response.id))
              )
            : undefined;
          success(downloaded ? { ...response, downloaded } : response);
          if (++found >= limit) break;
        }

        if (found < limit) await sleep(intervalMs);
      }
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
