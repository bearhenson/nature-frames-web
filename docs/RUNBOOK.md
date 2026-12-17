# Runbook

How to deploy Pale Blue · Web, put things back when something breaks, and handle its keys. Setup from scratch is in the README.

## Where it runs

| Piece | Where | Deployed by |
| --- | --- | --- |
| The site and photo list | GitHub Pages, https://bearhenson.github.io/pale-blue-web/ | The "Refresh photos and publish" Action |
| The search Worker | Cloudflare Workers, `pale-blue-search` on the bearhenson workers.dev subdomain | `npx wrangler deploy` by hand |

## Deploy

- **The site:** merge a pull request to `main`. The Action republishes the site with the live photo list, using no API requests. Watch it under the repository's Actions tab.
- **A fresh photo list now:** Actions › "Refresh photos and publish" › Run workflow. This uses about 25 of the hour's 50 Unsplash requests, so don't run it twice in an hour.
- **The Worker:** after a change to `worker/search.js`, run `npx wrangler deploy --config worker/wrangler.toml` from the repository folder.

## When something breaks

- **The site looks broken after a merge:** revert the pull request on GitHub (its Revert button opens a new pull request) and merge that. The Action republishes the old code.
- **The photo list is empty or stale:** check the latest Action run. A failed fetch usually means Unsplash's hourly limit ran out (wait an hour) or a secret is wrong (see Keys). The builder merges with the live list, so a bad run keeps the old photos rather than none.
- **Typed categories don't load:** check the Worker in the Cloudflare dashboard (Workers › `pale-blue-search` › Logs). To roll back, use Deployments › an earlier version › Rollback, or `npx wrangler rollback --config worker/wrangler.toml`.
- **Unsplash limit used up:** the builder stops when few requests remain, and the Worker stops below 30. Both recover by themselves within the hour; don't run the full builder locally to "fix" it.

## Keys

| Key | Lives in | Never in |
| --- | --- | --- |
| `UNSPLASH_ACCESS_KEY` | `.env` (local, gitignored), the repository secret, and the Worker's secret | The site, the photo list, git, logs |
| `NASA_API_KEY` | `.env` and the repository secret | The site, the photo list, git, logs |

To change the Unsplash key (for example, if it leaked):
1. Make a new key in the Unsplash developer dashboard and revoke the old one.
2. Update the repository secret: Settings › Secrets and variables › Actions › `UNSPLASH_ACCESS_KEY`.
3. Update the Worker: `npx wrangler secret put UNSPLASH_ACCESS_KEY --config worker/wrangler.toml`.
4. Update `.env` on the Mac, and the Mac app's `.env` too: the two share the key.
5. Run the Action once to check it.

The NASA key works the same way, without the Worker step.

## Before every push

Check the diff for keys: `git diff --cached | grep -iE "access_key|api_key|secret"` should show only names, never values.
