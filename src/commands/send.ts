import { Command } from "commander";
import fs from "fs";
import path from "path";
import { createHash } from "crypto";
import mime from "mime-types";
import { apiPost } from "../api.js";
import { success, error } from "../output.js";

function computeMD5Base64(filePath: string): string {
  const hash = createHash("md5");
  hash.update(fs.readFileSync(filePath));
  return hash.digest("base64");
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function registerSendCommand(program: Command) {
  program
    .command("send")
    .description("Upload files and get a shareable download link")
    .argument("<files...>", "Files to upload")
    .option("--title <title>", "Title for the share")
    .option("--message <message>", "Message to include with the share")
    .option(
      "--to <email...>",
      "Email recipient(s)",
      (val: string, prev: string[]) => {
        prev.push(val);
        return prev;
      },
      [] as string[]
    )
    .option("--password <password>", "Password-protect the share")
    .option(
      "--expires <duration>",
      'Expiration duration (e.g. "7d", "30d", "never")',
      "7d"
    )
    .option("--json", "Output JSON instead of human-readable text")
    .action(async (files: string[], opts) => {
      // 1. Validate files exist
      for (const file of files) {
        if (!fs.existsSync(file)) {
          error(`File not found: ${file}`);
        }
        const stat = fs.statSync(file);
        if (!stat.isFile()) {
          error(`Not a file: ${file}`);
        }
      }

      // 2. Request presigned upload URLs
      const blobs = files.map((f) => {
        const absPath = path.resolve(f);
        const stat = fs.statSync(absPath);
        return {
          filename: path.basename(absPath),
          byte_size: stat.size,
          content_type:
            mime.lookup(absPath) || "application/octet-stream",
          checksum: computeMD5Base64(absPath),
        };
      });

      if (!opts.json) {
        process.stderr.write(`Uploading ${files.length} file${files.length > 1 ? "s" : ""}...\n`);
      }

      const uploadResult = await apiPost("/share_uploads", { blobs });
      const uploadSlots = uploadResult.data || uploadResult;

      // 3. Upload each file directly to storage
      for (let i = 0; i < uploadSlots.length; i++) {
        const slot = uploadSlots[i];
        const filePath = path.resolve(files[i]);
        const filename = path.basename(filePath);
        const fileSize = fs.statSync(filePath).size;

        if (!opts.json) {
          process.stderr.write(
            `  ${filename.padEnd(20)} ${formatSize(fileSize).padStart(10)} ...`
          );
        }

        const fileBuffer = fs.readFileSync(filePath);
        const uploadHeaders: Record<string, string> = {
          ...slot.direct_upload.headers,
        };

        const uploadRes = await fetch(slot.direct_upload.url, {
          method: "PUT",
          headers: uploadHeaders,
          body: fileBuffer,
        });

        if (!uploadRes.ok) {
          const text = await uploadRes.text();
          error(
            `Failed to upload ${filename}: HTTP ${uploadRes.status} ${text}`
          );
        }

        if (!opts.json) {
          process.stderr.write(" ✓\n");
        }
      }

      // 4. Finalize the share
      const shareData: Record<string, any> = {
        signed_ids: uploadSlots.map((s: any) => s.signed_id),
      };
      if (opts.title) shareData.title = opts.title;
      if (opts.message) shareData.message = opts.message;
      if (opts.to && opts.to.length > 0) shareData.to = opts.to;
      if (opts.password) shareData.password = opts.password;
      if (opts.expires) shareData.expires_in = opts.expires;

      const shareResult = await apiPost("/shares", shareData);
      const share = shareResult.data || shareResult;

      // 5. Output
      if (opts.json) {
        success(share);
      } else {
        process.stderr.write(`\nDownload link: ${share.url}\n`);
        if (share.expires_at) {
          process.stderr.write(`Expires: ${formatDate(share.expires_at)}\n`);
        }
        if (opts.to && opts.to.length > 0) {
          const names = opts.to.join(", ");
          process.stderr.write(
            `${names} will receive an email with the download link.\n`
          );
        }
        // Print just the URL to stdout for easy piping
        console.log(share.url);
      }
    });
}
