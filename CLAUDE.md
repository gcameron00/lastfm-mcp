# Notes for Claude

This is Graham's fork of [rianvdm/lastfm-mcp](https://github.com/rianvdm/lastfm-mcp), running at
https://lastfm-mcp.gcameron.com. `AGENTS.md` is the original's guide: follow it for the code (structure, style,
tests), but where it covers deploys, releases, staging or the usage dashboard, the notes below win.

## What differs here

- **One environment.** No `[env.production]`, `deploy:prod` or `setup:prod`. Cloudflare Workers Builds deploys `main`
  and builds a preview for every other branch. Don't add a deploy job to GitHub Actions.
- **Previews use the live KV namespaces and secrets**, and sit behind Cloudflare Access.
- **Address:** `lastfm-mcp.gcameron.com` in `src/`, the README, `opencode.jsonc` and the tests that check it.
  `server.json` keeps the original's address: it is their registry entry, and this copy isn't published there.
- **No usage tracking:** the `TOOL_EVENTS` binding is left out on purpose. `dashboard/` is kept so merges stay easy,
  but it is never deployed.
- **Logging:** `src/utils/errors.ts` and its callers log the reason Last.fm gave, as text. Workers Logs drops an
  Error's message.
- **Library versions:** the MCP libraries, `agents` and `zod` are newer than the original's. When catching up, keep
  whichever version is newer.
- **Request size:** `/mcp` refuses bodies over 128 KB (`src/utils/requestBodyLimit.ts`).
- **Privacy links** point to the README's Privacy section. Keep that section true when storage or logging changes.
- No releases, tags or registry publishing from here.

## Fixing a bug

Look at the original first; it may already be fixed there:

```bash
git fetch https://github.com/rianvdm/lastfm-mcp main
git log --oneline HEAD..FETCH_HEAD
```

If it is, catch up (below) rather than writing a second fix. Open every issue and pull request in
`gcameron00/lastfm-mcp`, never in the original.

## Catching up with the original

1. Branch from `main`, then `git merge FETCH_HEAD`. Take their code, and put back only the differences listed above.
2. Check for new secrets or bindings in their `wrangler.toml` and README, and tell Graham before he merges.
3. Run lint, the format check, both test suites and the build.
4. Graham merges with **Create a merge commit**. A squash loses the link to the original, and the next catch-up
   conflicts all over again.

@AGENTS.md
