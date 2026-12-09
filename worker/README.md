# Request relay (Cloudflare Worker)

Lets people **without a GitHub account** ask for a tool. The site's `/request` form posts here;
the Worker checks it and opens the public issue on `7oolguy/DoneForYou` with the `tool request` label.

- Bot protection: Cloudflare Turnstile + a honeypot field + 5 requests per IP per hour (IP hashed).
- `@mentions` in the text are defused, so a request can't ping GitHub users.
- The **optional email** goes only to Workers KV (`email:<issue>`, expires after a year). It is never
  written into the issue. Use it once to say the tool is done, then delete it (see below).

## One-time setup (you)

1. **Cloudflare account** (free): https://dash.cloudflare.com/sign-up
2. **Log in from this folder:** `npx wrangler login` (opens the browser).
3. **KV namespace:** `npx wrangler kv namespace create REQUESTS`, then paste the printed `id`
   into `wrangler.toml`.
4. **Turnstile widget:** Cloudflare dashboard → Turnstile → Add widget. Hostnames:
   `7oolguy.github.io` and `localhost`. Keep the **site key** (public) and **secret key**.
5. **GitHub token:** GitHub → Settings → Developer settings → Fine-grained tokens → new token.
   Repository access: only `7oolguy/DoneForYou`. Permissions: **Issues: Read and write**. Nothing else.
6. **Secrets** (paste them when asked; they never touch the repo):
   `npx wrangler secret put GITHUB_TOKEN` and `npx wrangler secret put TURNSTILE_SECRET`
7. **Deploy:** `npm run deploy`. Note the URL it prints (`https://doneforyou-requests.<you>.workers.dev`).
8. In `src/config/site.ts` (site repo), set `requests.api` to `<that URL>/request` and
   `requests.turnstileSiteKey` to the site key, then push. Until then `/request` sends people to GitHub.

## Local development

```bash
cp .dev.vars.example .dev.vars   # Cloudflare's test keys + DRY_RUN=1 (no GitHub calls)
npm install
npm run dev                      # http://localhost:8787
```

With `DRY_RUN=1` the response includes `preview`: the exact issue title and body it would post.

## Telling someone their tool is done

```bash
npm run notify -- 12 https://7oolguy.github.io/DoneForYou/tools/the-tool/   # opens a ready email
npm run notify -- 12 --forget                                               # after sending
```

Sending is manual (from your mail app) until the site has its own domain; automatic email needs a
verified sender domain.
