# deploy.md — taking it live

Two environments, each a full stack.

| | Production | Dev |
| --- | --- | --- |
| Web (Cloudflare Worker) | `bullsenergylithium.com` | `dev.bullsenergylithium.com` |
| API (Render) | `api.bullsenergylithium.com` — **paid** | `api-dev.bullsenergylithium.com` — free |
| Database (Atlas) | `store` | `store-dev` |
| Worker name | `store-web` | `store-web-dev` |

Config lives in [`render.yaml`](../render.yaml) (both API services) and
[`web/wrangler.jsonc`](../web/wrangler.jsonc) (both Workers).
[`DEPLOY-WEB.md`](./DEPLOY-WEB.md) has the Cloudflare detail.

**Only production is on a paid Render plan, and that is forced.** The free tier
grants 750 instance-hours a month; one service running continuously uses ~744.
A second free service would exhaust the grant and suspend *both*. Dev stays
free and sleeps after 15 minutes idle — a ~1 minute wake on first request,
which is fine for dev and is not fine for customers.

Payments are Razorpay, in **test mode** until section 9 says otherwise. Each
environment gets its **own webhook and its own webhook secret**.

> `PROMPTS.md` assumes Vercel for the web app. That changed in Phase 1 — it is
> Cloudflare Workers, and the differences are real (build-time vs runtime env
> vars especially). Follow this file, not that one.

---

## 0. Before anything else: rotate the leaked credentials

`api/.env.example` is a committed file, and until Phase 3.3 it held the **real
Atlas username and password and the real `JWT_SECRET`**. They were pushed to
GitHub in commit `d738bfd` and are in the repository history.

Sanitising the file does not unpublish them. Before you deploy:

1. **Atlas** → Database Access → edit the user → *Edit Password* → autogenerate.
   Update `MONGODB_URI` everywhere (your `api/.env`, Render).
2. **Generate a new `JWT_SECRET`** — `openssl rand -base64 48`. Every existing
   session is signed out when you change it, which is the point.
3. Decide about the history itself. Rotating makes the exposure harmless, so
   this is optional: either leave it, or rewrite with
   [`git filter-repo`](https://github.com/newren/git-filter-repo) and
   force-push. Rewriting breaks every existing clone, so rotate first and treat
   the rewrite as housekeeping.

Never put a real value in a `.env.example` again. Real values go in `.env`,
which is gitignored.

---

## 1. Order of operations

Do **dev first, end to end**, then repeat for production. Dev is where you find
out which step you got wrong, and getting it wrong there costs nothing.

```
1. DNS       — put bullsenergylithium.com on Cloudflare (section 1a)
2. Atlas     — one cluster, two databases: store and store-dev
3. API dev   — Render free service -> api-dev.bullsenergylithium.com
4. Web dev   — pnpm deploy:dev     -> dev.bullsenergylithium.com
5. Verify    — walk section 8 against dev
6. API prod  — Render paid service -> api.bullsenergylithium.com
7. Web prod  — pnpm deploy:prod    -> bullsenergylithium.com
8. Razorpay  — one webhook per API
9. Verify    — walk section 8 against production
10. Delete the old temporary free service and the store-web.*.workers.dev URL
```

Unlike the old workers.dev setup, there is **no circular CORS step**: every URL
is known in advance because you chose the domains, so `WEB_ORIGIN` can be set
correctly the first time. That is the main practical win of custom domains.

### 1a. DNS

The apex domain has to be a **zone in your Cloudflare account** — a Worker
cannot serve `bullsenergylithium.com` otherwise. At your registrar, change the
nameservers to the pair Cloudflare gives you when you add the site. Propagation
is usually minutes.

Once the zone is active:

| Record | Managed by | Created how |
| --- | --- | --- |
| `bullsenergylithium.com` | Cloudflare Workers | automatically, from `custom_domain` in `wrangler.jsonc` |
| `www.bullsenergylithium.com` | Cloudflare Workers | automatically, same |
| `dev.bullsenergylithium.com` | Cloudflare Workers | automatically, same |
| `api.bullsenergylithium.com` | Render | CNAME to the value Render shows under Settings → Custom Domains |
| `api-dev.bullsenergylithium.com` | Render | CNAME, same way |

Set the two Render CNAMEs to **DNS only** (grey cloud), not proxied. Proxying
Render through Cloudflare adds a second TLS hop you do not need and can break
the Razorpay webhook's raw-body signature if anything rewrites the request.

## 2. Atlas

1. **One** cluster is enough — the free M0 can hold both databases. Pick the
   region nearest your Render region (`render.yaml` uses Singapore).
2. **Database Access** → a user with *Read and write to any database*.
3. **Network Access** → allow `0.0.0.0/0`. Free Render services have no fixed
   outbound IP, so there is nothing narrower to allow. The database is still
   protected by its credentials — which is why section 0 matters.
4. Two connection strings, differing only in the database name:

   ```
   prod: mongodb+srv://<user>:<pw>@<cluster>.mongodb.net/store?retryWrites=true&w=majority
   dev:  mongodb+srv://<user>:<pw>@<cluster>.mongodb.net/store-dev?retryWrites=true&w=majority
                                                        ^^^^^^^^^
   ```

   A database is created on first write, so there is nothing to set up — just
   use the name. **Getting this wrong is the one mistake with real
   consequences:** a dev API pointed at `store` will write test orders and
   delete products in your live shop.

   > This also closes the old issue where the URI had no database name at all
   > and everything landed in a database literally called `test`.

5. **Backups.** M0 has no automated backups. Before any migration or bulk
   change: `mongodump --uri "<prod URI>" --out ./backup-$(date +%F)`.

## 3. API on Render

`render.yaml` defines **both** services. *New → Blueprint* and point it at the
repo, or create each by hand with these settings:

| Setting | Value | Why |
| --- | --- | --- |
| Root Directory | **blank** (the repo root) | pnpm needs the workspace root to resolve `@store/shared` |
| Build Command | `pnpm install --frozen-lockfile && pnpm --filter @store/api build` | tsup bundles `@store/shared` in; it ships as raw TS and has no build of its own |
| Start Command | `node api/dist/server.js` | |
| Health Check Path | `/health` | |
| Node version | **22** | `NODE_VERSION=22` — pnpm 11 requires Node ≥ 22.13 (it loads `node:sqlite`). Pinning 20 fails the build immediately |
| Plan | `starter` for prod, `free` for dev | see the top of this file |

`server.ts` already listens on `process.env.PORT`, and `app.ts` sets
`trust proxy`, without which every rate limit would meter Render's proxy
instead of the caller.

Then Settings → **Custom Domains** → add `api.bullsenergylithium.com` (and
`api-dev.` on the dev service) and create the CNAME it asks for (section 1a).

### Environment variables

Set these in the Render dashboard. **No real value belongs in the repo.**
The two services differ in the four marked **differs**.

| Variable | Production | Dev |
| --- | --- | --- |
| `NODE_ENV` | `production` | `production` — the deployment is production-shaped; only the data differs |
| `PORT` | *(injected by Render — do not set)* | same |
| `MONGODB_URI` | **differs** — `…/store` | **differs** — `…/store-dev` |
| `JWT_SECRET` | **differs** — 32+ random chars | **differs** — a *different* secret, so a dev token is useless against prod |
| `WEB_ORIGIN` | `https://bullsenergylithium.com,https://www.bullsenergylithium.com` | `https://dev.bullsenergylithium.com` |
| `RAZORPAY_WEBHOOK_SECRET` | **differs** — its own webhook | **differs** — its own webhook |
| `JWT_EXPIRES_IN` | `7d` | `7d` |
| `RAZORPAY_KEY_ID` / `_KEY_SECRET` | the `rzp_test_…` pair | the same test pair is fine |
| `CLOUDINARY_*` | your Cloudinary account | same account is fine; images are shared |
| `RESEND_API_KEY`, `EMAIL_FROM` | your sender | same |
| `ADMIN_SEED_EMAIL` / `_PASSWORD` | only while seeding (section 6), then clear | same |

Every required variable is validated by Zod at boot: a missing one kills the
process with a message naming it, rather than failing on the first request.
An **empty** variable counts as unset.

### Dev is on the free plan

It sleeps after 15 minutes idle and takes about a minute to wake, so the first
request after a break is slow and the first webhook can time out. That is
survivable because Razorpay retries and `markOrderPaid` is idempotent — do not
"optimise" either away. Production is paid precisely so customers never meet
this.

## 4. Web on Cloudflare Workers

Two Workers from one config. `web/wrangler.jsonc` has an `env.production` and
an `env.dev` block; each carries its own Worker name, custom domain and
`API_URL_INTERNAL`.

```bash
cd web
pnpm exec wrangler login     # once
pnpm run deploy:dev          # -> store-web-dev  -> dev.bullsenergylithium.com
pnpm run deploy:prod         # -> store-web      -> bullsenergylithium.com
```

Each script builds with the matching `.env` file **and** the matching wrangler
environment, so a bundle cannot reach the wrong domain:

| Script | Vite mode → env file | `CLOUDFLARE_ENV` |
| --- | --- | --- |
| `build` / `preview` | `local` → `.env` | *(unset — localhost)* |
| `build:dev`, `deploy:dev` | `dev` → `.env.dev` | `dev` |
| `build:prod`, `deploy:prod` | `production` → `.env.production` | `production` |

### The thing that catches everyone

**`VITE_*` variables are build-time.** Vite inlines them into the bundle, so
they must exist wherever `pnpm build` runs — your machine, CI, or Cloudflare
Workers Builds. Setting a `VITE_*` as a *runtime* variable in the Cloudflare
dashboard does nothing at all: by then the bundle already exists.

`API_URL_INTERNAL` is the opposite — runtime, read through `process.env` during
SSR. It comes from `env.<name>.vars` in `wrangler.jsonc`, which is why there is
no `--var` flag on the deploy scripts any more.

Create these two gitignored files (`.env.example` documents them):

```bash
# web/.env.production
VITE_API_URL=https://api.bullsenergylithium.com
VITE_SITE_URL=https://bullsenergylithium.com

# web/.env.dev
VITE_API_URL=https://api-dev.bullsenergylithium.com
VITE_SITE_URL=https://dev.bullsenergylithium.com
```

> `VITE_SITE_URL` must be a **valid absolute URL**. It feeds `new URL()` in
> `lib/seo.ts`; an unreplaced `<placeholder>` used to throw and take down the
> whole `head()`, so every page silently lost its title, description, OG tags
> and product JSON-LD. That now degrades to a relative URL with a console
> warning instead, but the value still needs to be right.

### Custom domains

`custom_domain: true` in `wrangler.jsonc` makes Cloudflare create and manage
the DNS record. It only works if the zone is in the same Cloudflare account
(section 1a) — and it is the only way a Worker can serve an apex domain.

## 5. CORS

**CORS is the first thing that breaks, and it is silent.** A blocked request
looks like a network failure in the browser and logs nothing on the server. The
API prints its allowed origins on every boot — read the Render log before
debugging anything else.

`WEB_ORIGIN` is a comma-separated list of **exact** origins: scheme, host and
port, no path, no trailing slash. Trailing slashes are stripped anyway, because
it is such an easy thing to paste wrongly.

Each API allows only its own front end:

```
prod API  WEB_ORIGIN=https://bullsenergylithium.com,https://www.bullsenergylithium.com
dev  API  WEB_ORIGIN=https://dev.bullsenergylithium.com
```

Do **not** add the dev origin to the production API. The dev site has its own
API; letting it reach production is how dev testing ends up in live data.

### Preview deployments

`WEB_ORIGIN_PREVIEW_SUFFIX` allows Cloudflare preview URLs by host suffix,
since every version gets a new hostname that cannot be listed in advance:

```
WEB_ORIGIN_PREVIEW_SUFFIX=-store-web-dev.<your-subdomain>.workers.dev
```

A preview origin is allowed when it is **https** and its host ends with that
suffix. Keep it narrow enough to name only your own Worker in your own account.
A bare `.workers.dev` would let any site hosted on Cloudflare call the API, so
the API **refuses to start** on one of the known shared domains. Set this on
the **dev** API only, if at all — never on production.

## 6. Seeding

The scripts are compiled into `dist`, so they run on a deployed instance where
`tsx` is not installed. Use each service's Render **Shell** tab, or run locally
with `MONGODB_URI` pointed at the database you mean to seed.

```bash
node api/dist/scripts/seed-products.js   # the 24-product catalogue
node api/dist/scripts/seed-admin.js      # needs ADMIN_SEED_EMAIL / _PASSWORD set
```

Seed **both** databases: `store-dev` so the dev site has something to show, and
`store` for production. Check twice which `MONGODB_URI` is in your shell before
running either — this is the easiest way to write dev data into the live shop.

`seed-products` upserts by deterministic id, so re-running it never duplicates
and never deletes products an admin added. It *does* overwrite admin edits to a
seeded product, which is the point of re-running it — so stop running it once
production has real products.

`seed-admin` reads `ADMIN_SEED_EMAIL` and `ADMIN_SEED_PASSWORD` and upserts
that user with `role: 'admin'`. There is no admin signup route — this is the
only way an admin exists. Re-running it with a new password is how you rotate
one. **Clear both variables afterwards**; a live admin password sitting in the
environment is a liability. Use a *different* admin password for dev and prod.

> `node api/dist/scripts/migrate-paise-to-rupees.js` also exists, from the
> switch to whole rupees. A freshly seeded database is already in rupees and
> must **not** be migrated. The script refuses to double-convert, but there is
> no reason to run it on fresh data.

### Test data already in the live database

Accounts matching `smoke-test-*`, `deploy-check-*`, `harness-*@example.com`,
`phase3-verify-*`, `repro-*`, `pay-*` and `paths-*`, plus their orders, are
from development. They show up in the admin panel as real customers. Delete
them before launch:

```js
// mongosh "<MONGODB_URI>"
const re = /^(smoke-test-|deploy-check-|harness-|phase3-verify-|repro-|pay-|paths-|rupee-)/
const ids = db.users.find({ email: re }, { _id: 1 }).toArray().map(u => u._id)
db.orders.deleteMany({ user: { $in: ids } })
db.users.deleteMany({ _id: { $in: ids } })
```

---

## 7. Razorpay

### Webhooks — one per environment

Razorpay delivers to a URL, and each API verifies the signature with its own
`RAZORPAY_WEBHOOK_SECRET`. Two APIs therefore need **two webhooks with two
different secrets**. A single webhook pointed at production would leave every
dev order stuck `pending`.

Dashboard → **Settings → Webhooks → Add New Webhook**, twice:

| | URL | Secret |
| --- | --- | --- |
| Production | `https://api.bullsenergylithium.com/webhooks/razorpay` | matches prod `RAZORPAY_WEBHOOK_SECRET` |
| Dev | `https://api-dev.bullsenergylithium.com/webhooks/razorpay` | matches dev `RAZORPAY_WEBHOOK_SECRET` |

**Active events** on both: `payment.captured`, `order.paid`, `payment.failed`.

Redeploy the API after changing a secret. Check **Recent Deliveries** shows a
`200` on each. A dev delivery may take a minute the first time — the free
service is asleep.

If a webhook still points at a dead ngrok URL from local testing, orders sit
`pending` even though the customer paid. `/payments/verify` usually covers it,
but the webhook is the source of truth and the only thing that works when the
customer closes the tab.

See [`payments.md`](./payments.md) for the whole flow and local ngrok testing.

### Going live

Keep `rzp_test_` keys until you deliberately switch (CLAUDE.md section 6.8).
The API warns loudly on every boot if the key is not a test key.

Razorpay reviews your policy pages before activating a live account.
**`/terms`, `/privacy`, `/refund-policy`, `/shipping-policy` and `/contact` are
still placeholders** with a visible "TODO: replace with real policy" banner,
and `/contact` has TODO markers for the registered address, phone and support
email. These block go-live, not deployment.

Switching to live means: new `RAZORPAY_KEY_ID` / `KEY_SECRET` on Render, a new
`VITE_RAZORPAY_KEY_ID` **rebuild** of the web app (it is build-time), and a
re-registered webhook with a new secret.

---

## 8. Verify a deployment

Run this against dev first (`api-dev.` / `dev.`), then production.

```bash
API=https://api.bullsenergylithium.com
WEB=https://bullsenergylithium.com

curl -s $API/health                      # {"data":{"status":"ok",...}}
curl -s "$API/products?pageSize=2"       # real catalogue, prices in rupees

# CORS: must echo the web origin back, or the browser is blocked
curl -s -D- -o /dev/null -H "Origin: $WEB" $API/health | grep -i access-control-allow-origin

# SSR: prices in the initial HTML prove the Worker reached the API
curl -s $WEB/ | grep -o '₹[0-9,]*' | head -3

# SEO: the product name, not the generic site title
curl -s $WEB/products/18650-cell-holder-4x5-grid-10-pack | grep -o '<title>[^<]*'
```

Then in a browser:

1. Sign up, sign out, sign back in.
2. Add to cart → checkout → pay with test card `4111 1111 1111 1111` (any
   future expiry, any CVV).
3. The confirmation page reaches "Thank you for your order", and the cart
   clears only then.
4. Razorpay → Recent Deliveries shows a `200` on **that environment's** webhook.
5. `/admin/login` with the seeded admin; products, users and orders all list.
6. On dev only: confirm the order landed in `store-dev`, not `store`.

## 9. Rolling back

**Web (Cloudflare).** Workers → the worker → **Deployments** → previous version
→ *Rollback*. Remember `VITE_*` values are baked into each build, so rolling
back the Worker also rolls back the API URL it calls.

**API (Render).** Dashboard → the service → **Events** → previous deploy →
*Rollback*, or redeploy a specific commit from **Manual Deploy**. Rollback does
**not** revert environment variables — if the bad deploy came with an env
change, change it back by hand.

**Database.** There is no rollback. Restore from the `mongodump` in section 2.
Migrations are the dangerous ones: `migrate-paise-to-rupees.js --dry` prints
what it would do and writes nothing — always run that first.

**Order for a bad release:** roll the web app back first (instant, and it is
what customers see), then the API. Rolling the API back while the old web
bundle is still live is the combination most likely to produce a contract
mismatch.

**Dev is the real safety net.** Both environments deploy from the same branch,
so anything you can roll back in production you could have caught by deploying
to dev first.

## 10. Still open before launch

1. **Rotate the leaked Atlas and JWT credentials** (section 0).
2. **Delete the old temporary setup** once the new domains work: the
   `bulls-energy-batteries` free Render service, and the
   `store-web.yash-1d2.workers.dev` URL. Leaving the old API running costs you
   nothing on the free tier but is a second, unmonitored door to your data.
3. **Policy pages are placeholders** — `/terms`, `/privacy`, `/refund-policy`,
   `/shipping-policy` and `/contact` carry a visible "TODO: replace with real
   policy" banner, and `/contact` has TODO markers for the registered address,
   phone and support email. Razorpay reviews these before activating a live
   account, so they block go-live.
4. **Cloudinary has never run for real.** Every test mocks it. Upload one image
   through the admin product form against dev to prove it works.
5. **Delete the development accounts and orders** from the old database if you
   are carrying any data across (section 6).
6. **Set a custom-domain redirect** from `www.` to the apex, or decide to serve
   both — right now both resolve to the same Worker, which is fine but means
   two canonical hosts unless `VITE_SITE_URL` settles it (it does: canonicals
   all point at the apex).
7. No monitoring, no uptime check, no Atlas backup schedule. Phase 5.
