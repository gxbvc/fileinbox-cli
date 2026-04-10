import { Command } from "commander";
import fs from "fs";
import path from "path";
import { Readable } from "stream";
import { pipeline } from "stream/promises";
import { apiGet, apiGetRaw } from "../api.js";
import { success, error } from "../output.js";

async function downloadFile(
  slug: string,
  responseId: string,
  fileId: string,
  filename: string,
  outputPath: string
): Promise<string> {
  const res = await apiGetRaw(
    `/pages/${slug}/responses/${responseId}/files/${fileId}`
  );

  const dest = fs.statSync(outputPath, { throwIfNoEntry: false })?.isDirectory()
    ? path.join(outputPath, filename)
    : outputPath;

  const body = res.body;
  if (!body) error("Empty response body");

  const nodeStream = Readable.fromWeb(body as any);
  await pipeline(nodeStream, fs.createWriteStream(dest));
  return dest;
}

export function registerDownloadCommands(program: Command) {
  program
    .command("download")
    .description("Download files from a response")
    .argument("<slug>", "Page slug")
    .argument("<responseId>", "Response ID")
    .argument("[fileId]", "File ID (omit to download all files)")
    .option("-o, --output <path>", "Output path (file or directory)", ".")
    .action(async (slug, responseId, fileId, opts) => {
      if (fileId) {
        // Download single file - need to get response to find filename
        const resp = await apiGet(`/pages/${slug}/responses/${responseId}`);
        const file = resp.data.files.find(
          (f: any) => String(f.id) === String(fileId)
        );
        const filename = file?.filename || `file-${fileId}`;
        const dest = await downloadFile(
          slug,
          responseId,
          fileId,
          filename,
          opts.output
        );
        success({ downloaded: dest });
      } else {
        // Download all files from response
        const resp = await apiGet(`/pages/${slug}/responses/${responseId}`);
        const files = resp.data.files || [];
        if (files.length === 0) {
          success({ downloaded: [], message: "No files in this response" });
          return;
        }

        // Ensure output dir exists
        if (opts.output !== "." && !fs.existsSync(opts.output)) {
          fs.mkdirSync(opts.output, { recursive: true });
        }

        const downloaded: string[] = [];
        for (const file of files) {
          if (file.gated) continue;
          const dest = await downloadFile(
            slug,
            responseId,
            String(file.id),
            file.filename,
            opts.output
          );
          downloaded.push(dest);
        }
        success({ downloaded });
      }
    });
}
