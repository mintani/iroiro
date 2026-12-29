# Deploy to Cloudflare Workers

The deployment is two files: `alchemy.run.ts` declares the Worker and `open-next.config.ts`
configures the adapter. [Alchemy](https://alchemy.run) runs it — it builds the app with
[`@opennextjs/cloudflare`](https://opennext.js.org/cloudflare) and uploads the Worker with the
prerendered page and the static assets. There is no wrangler file.

## 1. Connect your Cloudflare account

Credentials live in `~/.alchemy/profiles.json`, never in the repo. Connect the account once — the
prompt offers OAuth in the browser or an API token you paste:

```bash
bunx alchemy profile edit --add Cloudflare
```

`bunx alchemy profile show` lists what is connected.

CI has no profile: set `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` there instead.

## 2. Deploy

```bash
bun run deploy
```

The first run asks twice. Once to create the state store, where Alchemy records what it deployed: a
Worker named `alchemy-state-store` and two secrets in the account Secrets Store. Then once to
approve the plan (`+ Website`). Nothing about either lands in the repo.

It prints the URL when it finishes:

```
{
  url: "https://iroiro.<your-account-subdomain>.workers.dev",
}
```

The Worker name is pinned to `iroiro` in `alchemy.run.ts`, so the URL never changes. The account
subdomain is shown in the Cloudflare dashboard under **Workers & Pages**. Deploys run in the `prod`
stage, so your machine and CI update the same Worker instead of fighting over the name.

Run it again after a change. Alchemy hashes the files the build reads, so an unchanged tree reports
no changes and skips the build.

## 3. Preview locally (optional)

```bash
bun run preview
```

This builds the Worker and serves it under `workerd`, the runtime Cloudflare uses, with production
asset routing. It reads the credentials from step 1, because the Worker's configuration is resolved
against the account even though the server is local.

`bun dev` is still the fastest loop for day-to-day work; it runs the normal Next.js dev server on
http://localhost:3000.

## 4. Add a custom domain (optional)

The domain must already be a zone on the same Cloudflare account. Add `domain` to the Website:

```ts
export const Website = Cloudflare.Website.Nextjs("Website", {
  name: "iroiro",
  domain: "iroiro.example.com",
});
```

`bun run deploy` creates the DNS record and the certificate, and the stack output becomes
`https://iroiro.example.com`. Use `routes` instead when a pattern has to match paths.

## 5. Tear it down

```bash
bun run destroy
```

This deletes the Worker and its assets. The state store Worker stays behind for the next deploy.

## Deploy from GitHub Actions (optional)

Add two repository secrets:

- `CLOUDFLARE_API_TOKEN` - create it at **My Profile** -> **API Tokens** with the *Edit Cloudflare
  Workers* template
- `CLOUDFLARE_ACCOUNT_ID` - shown on the Workers overview page

Deploy once from your machine first, so the state store exists without a prompt in CI. Then save
this as `.github/workflows/deploy.yaml`:

```yaml
name: Deploy

on:
  push:
    branches: [main]
  workflow_dispatch:

concurrency:
  group: deploy-${{ github.ref }}
  cancel-in-progress: true

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup Bun
        uses: oven-sh/setup-bun@v2

      - name: Install
        run: bun install --frozen-lockfile

      - name: Deploy
        run: bun run deploy --yes
        env:
          CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
```

## Notes

- `public/_headers` marks `/_next/static/*` as immutable so Cloudflare caches hashed assets for a
  year.
- `next/image` optimization is off (`images.unoptimized`), so the Worker needs no Images binding.
- The incremental cache reads the payloads shipped with the static assets and never writes. Every
  route is prerendered, so there is nothing to revalidate; a write attempt logs
  `StaticAssetsIncrementalCache: Failed to set to read-only cache` and changes nothing.
- `bun run preview` clears `npm_execpath` so the Alchemy CLI runs under node. Under bun, its dev
  watcher also hooks the project's own `node_modules` and breaks CJS imports there
  (alchemy 2.0.0-beta.77).
- Alchemy is a beta on an Effect release candidate: `package.json` pins `alchemy`, `effect` and the
  `@effect/*` packages Alchemy pulls in to the exact versions that work together. Bump them
  together.
