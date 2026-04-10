# Plan: Add `fileinbox send` Command

## Overview

Add a `send` command to the CLI that uploads files and returns a shareable download link. The CLI handles the presigned upload flow transparently — the user just runs `fileinbox send report.pdf` and gets back a URL.

## How It Works

The send flow is a 3-step dance with the API:

1. **Request presigned URLs** — `POST /api/v1/share_uploads` with file metadata (name, size, content-type). Returns presigned upload URLs for each file.
2. **Upload directly to storage** — CLI uploads each file directly to DO Spaces using the presigned URLs. Shows progress bar per file.
3. **Finalize the share** — `POST /api/v1/shares` with the `signed_id`s from step 1, plus title/message/recipients/password/expiry. Returns the download URL.

This mirrors the existing `submit` flow but uses the shares API instead of submissions.

## Commands

```bash
# Basic send
fileinbox send report.pdf                          # Upload → get download link
fileinbox send report.pdf slides.pptx              # Multiple files
fileinbox send *.pdf                               # Glob patterns (shell expands)

# With options
fileinbox send report.pdf --title "Q4 Report"
fileinbox send report.pdf --message "Here's the quarterly report. See page 3 for the summary."
fileinbox send report.pdf --to sarah@example.com
fileinbox send report.pdf --to alice@co.com --to bob@co.com
fileinbox send report.pdf --password secret123
fileinbox send report.pdf --expires 7d             # 7 days (free tier default)
fileinbox send report.pdf --expires 30d            # 30 days (Pro only)
fileinbox send report.pdf --expires never          # No expiration (Pro only)

# JSON output for scripting/LLMs
fileinbox send report.pdf --json

# Manage shares
fileinbox shares list                              # List your shares
fileinbox shares list --json
fileinbox shares get k8m2x9p3                      # Share details
fileinbox shares delete k8m2x9p3                   # Delete a share
```

## CLI Output

### Human mode (default)

```
$ fileinbox send report.pdf slides.pptx --title "Q4 Report" --to sarah@example.com
Uploading 2 files...
  report.pdf      2.1 MB ✓
  slides.pptx    14.8 MB ✓

Download link: https://fileinbox.com/dl/k8m2x9p3
Expires: March 19, 2026
Sarah will receive an email with the download link.
```

Human messages go to stderr so stdout stays clean for piping.

### JSON mode (`--json`)

```json
{
  "ok": true,
  "data": {
    "id": "k8m2x9p3",
    "url": "https://fileinbox.com/dl/k8m2x9p3",
    "title": "Q4 Report",
    "files": [
      {"name": "report.pdf", "size": 2097152},
      {"name": "slides.pptx", "size": 15519744}
    ],
    "to": ["sarah@example.com"],
    "expires_at": "2026-03-19T16:17:42Z",
    "download_count": 0
  }
}
```

### Error messages

```
$ fileinbox send huge.mov
Error: File "huge.mov" (450 MB) exceeds the 100 MB free tier limit.
Upgrade to Pro for 10 GB per file: https://fileinbox.com/pricing

$ fileinbox send file.pdf
Error: You've used all 25 free shares (25/25).
Upgrade to Pro for unlimited sharing: https://fileinbox.com/pricing

$ fileinbox send nonexistent.pdf
Error: File not found: nonexistent.pdf
```

## File Structure

New/modified files:

```
src/commands/
  send.ts          # NEW — fileinbox send <files...>
  shares.ts        # NEW — fileinbox shares list/get/delete
src/cli.ts         # MODIFIED — register new commands
```

## Implementation Details

### `send.ts`

```typescript
// Pseudocode for the send flow:

async function send(files: string[], options) {
  // 1. Validate files exist and are readable
  for (const file of files) {
    if (!existsSync(file)) error(`File not found: ${file}`)
    const stat = statSync(file)
    // Size check happens server-side, but we can show a nice error early
  }

  // 2. Request presigned upload URLs
  const blobs = files.map(f => ({
    filename: basename(f),
    byte_size: statSync(f).size,
    content_type: lookup(f) || "application/octet-stream",
    checksum: computeMD5Base64(f)
  }))

  const { data: uploadSlots } = await apiPost("/api/v1/share_uploads", { blobs })

  // 3. Upload each file directly to storage
  for (const [i, slot] of uploadSlots.entries()) {
    const filePath = files[i]
    stderr(`  ${basename(filePath)}  ${formatSize(slot.byte_size)} ...`)

    await fetch(slot.direct_upload.url, {
      method: "PUT",
      headers: slot.direct_upload.headers,
      body: readFileSync(filePath)  // For large files, use streaming
    })

    stderr(` ✓\n`)
  }

  // 4. Finalize the share
  const shareData = {
    signed_ids: uploadSlots.map(s => s.signed_id),
    title: options.title,
    message: options.message,
    to: options.to,      // array of emails
    password: options.password,
    expires_in: options.expires   // "7d", "30d", "never"
  }

  const { data: share } = await apiPost("/api/v1/shares", shareData)

  // 5. Output
  if (options.json) {
    stdout(JSON.stringify({ ok: true, data: share }, null, 2))
  } else {
    stderr(`\nDownload link: ${share.url}`)
    if (share.expires_at) stderr(`Expires: ${formatDate(share.expires_at)}`)
    if (options.to?.length) {
      const names = options.to.join(", ")
      stderr(`${names} will receive an email with the download link.`)
    }
  }
}
```

### MD5 Checksum

ActiveStorage requires a base64-encoded MD5 checksum for direct uploads. Compute with:

```typescript
import { createHash } from "crypto"
import { readFileSync } from "fs"

function computeMD5Base64(filePath: string): string {
  const hash = createHash("md5")
  hash.update(readFileSync(filePath))
  return hash.digest("base64")
}
```

For large files, stream the file through the hash instead of reading it all into memory.

### `shares.ts`

Simple CRUD wrapper:

- `shares list` → `GET /api/v1/shares` → table or JSON
- `shares get <code>` → `GET /api/v1/shares/:code` → detail view or JSON
- `shares delete <code>` → `DELETE /api/v1/shares/:code`

## Commander Registration

```typescript
// In cli.ts
import { registerSendCommand } from "./commands/send.js"
import { registerSharesCommands } from "./commands/shares.js"

registerSendCommand(program)
registerSharesCommands(program)
```

## Testing

Test against the dev server at `http://localhost:8529`:

```bash
export FILEINBOX_API_URL=http://localhost:8529
export FILEINBOX_API_TOKEN=fi_test_xxx

# Basic send
fileinbox send test.txt

# With all options
fileinbox send test.txt --title "Test" --message "Hello" --to test@example.com --json

# List shares
fileinbox shares list

# Delete
fileinbox shares delete <code>
```

## Implementation Order

1. Add `src/commands/send.ts` with the 3-step presigned upload flow
2. Add `src/commands/shares.ts` with list/get/delete
3. Register both in `cli.ts`
4. Build and test against dev server
5. Update README.md and AGENTS.md
6. `npm version patch && npm publish`
