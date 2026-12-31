# SAGAR CODE MCP

Remote MCP server exposing selected GitHub tools to compatible MCP clients.

## Deploy on Vercel
1. Import this repository into Vercel.
2. Keep the root directory at the repository root.
3. Deploy with the default settings.
4. The MCP endpoint will be `https://YOUR-PROJECT.vercel.app/api/mcp`.

## Optional GitHub write access
Public repository read/search tools work without a token. To enable create, update, and delete:
1. Create a GitHub fine-grained personal access token limited to the repositories you intend this server to modify.
2. Grant **Contents: Read and write**.
3. Add it in Vercel Project Settings → Environment Variables as `GITHUB_TOKEN`.
4. Redeploy. Never commit the token or share it in chat.

## Tools
- `github_list_repositories`
- `github_read_file`
- `github_search_repositories`
- `github_create_or_update_file` (requires `GITHUB_TOKEN`)
- `github_delete_file` (requires `GITHUB_TOKEN`)

This is a GitHub MCP tool server, not Claude Code itself. It does not provide an AI model, shell, or access to files on your phone. The connected AI client supplies reasoning and decides when to call tools.

## Local development
Run `npm install`, then `npm run dev` with the Vercel CLI installed.
