# Plan: Implement fileinbox-cli

## Overview

Build a TypeScript CLI (`fileinbox`) that provides full coverage of the Fileinbox API. Published to NPM as `fileinbox`. Uses Commander, dotenv, ESM, and the standard `{ok, data}` JSON envelope.

## Reference

- **API docs**: Read the rendered API doc at `~/projects/fileinbox/rails-fileinbox/config/api_docs.md`
- **CLI best practices**: `~/tools/agent-toolkit/BEST_PRACTICES.md`
- **Example CLI (TypeScript)**: `~/tools/meta-ads-cli/` (Commander, ESM, bin entry point pattern)
- **Dev server**: The Fileinbox dev server runs at `http://localhost:8529`. Use this for testing. Check status with `systemctl --user status fileinbox-dev`.

## Commands

```
fileinbox auth login                    # Prompt for token, save to .env
fileinbox auth status                   # GET /ping → show user_id

fileinbox pages list                    # GET /pages
fileinbox pages get <slug>              # GET /pages/:slug
fileinbox pages create --slug <s> [--title <t>] [--api-submissions]
fileinbox pages update <slug> [--title <t>] [--api-submissions]
fileinbox pages delete <slug>

fileinbox responses list <slug> [--since ISO8601]
fileinbox responses get <slug> <id>
fileinbox responses delete <slug> <id>

fileinbox download <slug> <response_id> <file_id> [-o path]
fileinbox download <slug> <response_id> [-o dir]   # all files

fileinbox submit <slug> [--answer key=value ...] [--file path ...] [--access-code code]
```

### `submit` command behavior

This is the star command. It does everything in one shot:

1. `GET /pages/:slug` to fetch questions (to determine which question ID to use for files)
2. For each `--file`, compute content-type from extension
3. POST multipart `answers` + `files` to `/api/v1/pages/:slug/submissions`
4. Return `{ ok: true, data: { id, created_at } }`

If the page only has one file question (the common case), `--file ./photo.jpg` auto-maps to it.
If there are multiple file questions, use `--file question_id=./photo.jpg` syntax.

The `--answer` flag uses `question_id=value` or `"Question Title=value"` (fuzzy match to question title).

### `download` command behavior

- With all 3 args (slug, response_id, file_id): download that specific file
- With 2 args (slug, response_id): download all files from that response
- `-o` specifies output path (file or directory). Default: current directory, using original filename.
- Follows the 302 redirect from the API.

## File Structure

```
fileinbox-cli/
├── bin/fileinbox.js           # #!/usr/bin/env node → import "../dist/cli.js"
├── src/
│   ├── cli.ts                 # Commander program definition
│   ├── config.ts              # dotenv + env validation (FILEINBOX_API_TOKEN, FILEINBOX_API_URL)
│   ├── api.ts                 # HTTP client: auth headers, error handling, JSON parsing
│   ├── output.ts              # {ok,data} / {ok:false,error} envelope + --pretty support
│   └── commands/
│       ├── auth.ts            # login (interactive prompt), status (GET /ping)
│       ├── pages.ts           # list, get, create, update, delete
│       ├── responses.ts       # list, get, delete
│       ├── download.ts        # file download with redirect following
│       └── submit.ts          # multipart submission (the star command)
├── package.json
├── tsconfig.json
├── .env.example
├── .gitignore
├── AGENTS.md
└── README.md
```

## Implementation Order

### Step 1: Scaffold project

Create all files. `package.json` with:
- `"name": "fileinbox"` (NPM package name)
- `"version": "0.1.0"`
- `"type": "module"`
- `"bin": { "fileinbox": "./bin/fileinbox.js" }`
- Dependencies: `commander`, `dotenv`, `mime-types` (for content-type detection on submit)
- DevDeps: `@types/node`, `tsx`, `typescript`
- Scripts: `build` (tsc), `dev` (tsx src/cli.ts)

`tsconfig.json`: ES2022, Node16 module resolution, strict, outDir: dist, rootDir: src.

`.env.example`:
```
FILEINBOX_API_TOKEN=
FILEINBOX_API_URL=https://fileinbox.com
```

### Step 2: Implement config.ts + api.ts + output.ts

- `config.ts`: Load .env, export `getToken()` and `getApiUrl()`. Token from `FILEINBOX_API_TOKEN` env var or `.env` file.
- `api.ts`: `apiGet(path)`, `apiPost(path, body)`, `apiPatch(path, body)`, `apiDelete(path)`, `apiPostMultipart(path, formData)`. All return parsed JSON. Handle auth header, error responses.
- `output.ts`: `success(data)` → `{ok:true, data}`, `error(msg, code)` → `{ok:false, error, code}`. `--pretty` flag for human-readable tables.

### Step 3: Implement auth commands

- `auth login`: Prompt for token via readline, write to `.env` file in the tool directory
- `auth status`: GET /ping, display result

### Step 4: Implement pages commands

- Standard CRUD mapping to API endpoints

### Step 5: Implement responses commands

- list, get, delete

### Step 6: Implement download command

- Use Node `fetch` with `redirect: "manual"` to get the signed URL, then stream to disk
- Or just use `redirect: "follow"` and pipe response body to file

### Step 7: Implement submit command (most complex)

- Parse `--answer` and `--file` args
- GET /pages/:slug to discover questions
- Build `FormData` with answers and files
- POST multipart to /submissions
- Return response ID

Use Node 18+ built-in `fetch` and `FormData` (no extra deps needed for multipart).

For file content-type detection, use a simple extension→mime map (or the `mime-types` package).

### Step 8: Build, link, and test manually

```bash
npm run build
npm link
fileinbox auth status
fileinbox pages list
fileinbox submit <test-slug> --answer "Email=test@example.com" --file ./test.txt
```

### Step 9: Write README.md and AGENTS.md

README: full docs with install, setup, all commands with examples.
AGENTS.md: terse cheatsheet.

### Step 10: Register

- `git init`, push to `gxbvc/fileinbox-cli`
- Add to `~/tools/sync.sh`
- Add to `~/tools/AGENTS.md`
- `npm link` for global access

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `FILEINBOX_API_TOKEN` | Yes | — | API token (starts with `fi_`) |
| `FILEINBOX_API_URL` | No | `https://fileinbox.com` | Base URL (useful for dev: `http://localhost:8529`) |

## Testing Notes

- Use the dev server at `http://localhost:8529` with `FILEINBOX_API_URL=http://localhost:8529`
- Create a test API token via the dev UI or rails runner
- Create a test page with `api_submissions_enabled: true`
- Test submit with real files

## NPM Publishing

When ready:
```bash
npm login
npm publish --access public
```

Users install with: `npm install -g fileinbox` → `fileinbox submit mypage --file ./doc.pdf`
Or one-shot: `npx fileinbox submit mypage --file ./doc.pdf`
