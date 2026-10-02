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

// Downloads every file in a response into outputDir. Gated responses (free plan,
// older than 30 days) have no download URLs, so they are skipped.
export async function downloadResponseFiles(
  slug: string,
  response: any,
  outputDir: string
): Promise<string[]> {
  const files = response.files || [];
  if (response.gated || files.length === 0) return [];

  fs.mkdirSync(outputDir, { recursive: true });

  const downloaded: string[] = [];
  for (const file of files) {
    if (!file.download_url) continue;
    downloaded.push(
      await downloadFile(
        slug,
        String(response.id),
        String(file.id),
        file.filename,
        outputDir
      )
    );
  }
  return downloaded;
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
      const resp = await apiGet(`/pages/${slug}/responses/${responseId}`);

      if (fileId) {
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
        if (resp.data.gated) {
          error(
            "These files are locked. Upgrade the team's plan to download them.",
            "gated"
          );
        }
        const downloaded = await downloadResponseFiles(
          slug,
          resp.data,
          opts.output
        );
        success(
          downloaded.length
            ? { downloaded }
            : { downloaded, message: "No files in this response" }
        );
      }
    });
}
