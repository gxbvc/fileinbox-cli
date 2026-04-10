# fileinbox-cli

CLI for the Fileinbox API. Manage upload pages, view responses, download files, and submit files.

## Commands

```bash
fileinbox auth login [token]                  # Save API token
fileinbox auth status                         # Check auth (GET /ping)

fileinbox pages list                          # List all pages
fileinbox pages get <slug>                    # Get page details + questions
fileinbox pages create --slug <s> [--title <t>] [--api-submissions]
fileinbox pages update <slug> [--title <t>] [--api-submissions | --no-api-submissions]
fileinbox pages delete <slug>

fileinbox responses list <slug> [--since ISO8601]
fileinbox responses get <slug> <id>
fileinbox responses delete <slug> <id>

fileinbox download <slug> <responseId> [fileId] [-o path]   # Download file(s)
fileinbox submit <slug> [--answer key=value ...] [--file path ...] [--access-code code]

fileinbox send <files...> [--title t] [--message m] [--to email ...] [--password pw] [--expires 7d] [--json]
fileinbox shares list                             # List your shares
fileinbox shares get <code>                       # Get share details
fileinbox shares delete <code>                    # Delete a share
```

## Examples

```bash
# Submit a file with an email answer
fileinbox submit mypage --answer "q_default_email=user@example.com" --file ./report.pdf

# Submit using question title (fuzzy match)
fileinbox submit mypage --answer "Your email=user@example.com" --file ./photo.jpg

# Download all files from a response
fileinbox download mypage 42 -o ./downloads/

# Download a specific file
fileinbox download mypage 42 10 -o ./report.pdf

# List responses since a date
fileinbox responses list mypage --since 2025-01-01T00:00:00Z

# Send files and get a download link
fileinbox send report.pdf
fileinbox send report.pdf slides.pptx --title "Q4 Report" --to sarah@example.com
fileinbox send report.pdf --password secret123 --expires 30d --json

# Manage shares
fileinbox shares list
fileinbox shares delete k8m2x9p3
```

## Output

JSON envelope: `{"ok": true, "data": ...}` or `{"ok": false, "error": "...", "code": "..."}`.
Use `--pretty` for indented output.

Requires `.env` with `FILEINBOX_API_TOKEN`. Optional: `FILEINBOX_API_URL` (default: `https://fileinbox.com`).
