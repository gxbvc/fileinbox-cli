# fileinbox-cli

CLI for the [Fileinbox](https://fileinbox.com) API. Manage upload pages, view responses, download files, and submit files programmatically.

## Prerequisites

- Node.js 18+

## Setup

```bash
npm install -g fileinbox
# or
git clone https://github.com/gxbvc/fileinbox-cli.git
cd fileinbox-cli
npm install && npm run build && npm link
```

Log in. This opens fileinbox.com with a new token form already filled in. Create the token, copy it, and paste it back:

```bash
fileinbox auth login
```

The token is saved to `~/.config/fileinbox/config.json` (mode 600). You do not need a token to `submit` files to someone else's page.

Or set environment variables:

```bash
export FILEINBOX_API_TOKEN=fi_xxxxx
export FILEINBOX_API_URL=https://fileinbox.com  # optional, defaults to this
```

## Commands

### Authentication

```bash
fileinbox auth login [token] [--no-browser] [--url URL]   # Open the token page, then save the token
fileinbox auth status                                    # Verify token works (GET /ping)
fileinbox auth logout                                    # Remove the saved token
```

### Pages

```bash
fileinbox pages list [--page N] [--per-page N]
fileinbox pages get <slug>
fileinbox pages create --slug <slug> [--title "Page Title"] [--api-submissions] [--access-code secret]
fileinbox pages update <slug> [--title "New Title"] [--api-submissions | --no-api-submissions]
fileinbox pages delete <slug>
```

### Responses

```bash
fileinbox responses list <slug> [--since 2025-01-01T00:00:00Z] [--page N] [--per-page N]
fileinbox responses get <slug> <id>
fileinbox responses delete <slug> <id>
fileinbox responses watch <slug> [--interval 30] [-o ./inbox] [--count N] [--since ISO8601]
```

`watch` checks for new responses and prints each one as a JSON line. With `-o`, it downloads each response's files to `./inbox/<responseId>/`. With `--count 1`, it exits after the first new response, which is useful for agents:

```bash
# Wait for the client's upload, save the files, then continue
fileinbox responses watch taxes --count 1 -o ./inbox
```

### Download Files

```bash
# Download a specific file
fileinbox download <slug> <responseId> <fileId> [-o output.pdf]

# Download all files from a response
fileinbox download <slug> <responseId> [-o ./downloads/]
```

Default output is the current directory using the original filename.

### Submit (⭐ Star Command)

Submit files and form answers to a page in one shot. No account or token needed. The page owner must turn on `api_submissions_enabled`. Each Fileinbox page lists its question IDs and an example command in a `<script type="text/llms.txt">` block.

```bash
# Simple: one file, one answer
fileinbox submit mypage --answer "q_default_email=user@example.com" --file ./report.pdf

# Multiple files
fileinbox submit mypage --answer "q_default_email=user@example.com" --file ./a.pdf --file ./b.jpg

# Use question title instead of ID (fuzzy match)
fileinbox submit mypage --answer "Your email=user@example.com" --file ./doc.pdf

# Multiple file questions: specify which question each file belongs to
fileinbox submit mypage --file "q_files_1=./report.pdf" --file "q_files_2=./photo.jpg"

# With access code
fileinbox submit mypage --answer "Email=user@example.com" --file ./doc.pdf --access-code secret123
```

**How it works:**
1. Fetches the page's questions from `GET /api/v1/pages/:slug/submissions/new` (public)
2. Maps `--answer` keys to question IDs (by ID or fuzzy title match)
3. Auto-maps `--file` to the file question (if there's only one)
4. POSTs multipart form data to `/api/v1/pages/:slug/submissions`

## Output Format

All commands output JSON to stdout:

```json
{"ok": true, "data": { ... }}
{"ok": false, "error": "message", "code": "ERROR_CODE"}
```

Use `--pretty` for indented output. Errors exit with code 1.

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `FILEINBOX_API_TOKEN` | No | from config | API token (starts with `fi_`). Overrides `~/.config/fileinbox/config.json` |
| `FILEINBOX_API_URL` | No | `https://fileinbox.com` | Base URL. Overrides the config file |

## Development

```bash
npm run dev -- pages list           # Run without building (via tsx)
npm run build                       # Compile TypeScript
FILEINBOX_API_URL=http://localhost:3112 fileinbox pages list  # Test against dev server
fileinbox auth login --url http://localhost:3112              # Or save the dev URL with the token
```

## License

MIT
