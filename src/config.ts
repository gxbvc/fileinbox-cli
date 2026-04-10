import dotenv from "dotenv";
import { fileURLToPath } from "url";
import path from "path";
import fs from "fs";

// Load .env from the tool's own directory
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const toolRoot = path.resolve(__dirname, "..");
const envPath = path.join(toolRoot, ".env");
dotenv.config({ path: envPath });

export function getToken(): string {
  const token = process.env.FILEINBOX_API_TOKEN;
  if (!token) {
    throw new Error(
      "FILEINBOX_API_TOKEN is required. Run `fileinbox auth login` or set it in .env"
    );
  }
  return token;
}

export function getApiUrl(): string {
  return (process.env.FILEINBOX_API_URL || "https://fileinbox.com").replace(
    /\/$/,
    ""
  );
}

export function getEnvPath(): string {
  return envPath;
}

export function writeTokenToEnv(token: string): void {
  let content = "";
  if (fs.existsSync(envPath)) {
    content = fs.readFileSync(envPath, "utf-8");
    if (content.match(/^FILEINBOX_API_TOKEN=/m)) {
      content = content.replace(
        /^FILEINBOX_API_TOKEN=.*/m,
        `FILEINBOX_API_TOKEN=${token}`
      );
    } else {
      content += `\nFILEINBOX_API_TOKEN=${token}\n`;
    }
  } else {
    content = `FILEINBOX_API_TOKEN=${token}\nFILEINBOX_API_URL=https://fileinbox.com\n`;
  }
  fs.writeFileSync(envPath, content, "utf-8");
  // Update process env so subsequent commands work
  process.env.FILEINBOX_API_TOKEN = token;
}
