# deploy.md — taking it live

Three services, three places:

| Part | Host | Config |
| --- | --- | --- |
| `@store/api` | **Render** (web service, free plan) | [`render.yaml`](../render.yaml) |
| `@store/web` | **Cloudflare Workers** | [`DEPLOY-WEB.md`](./DEPLOY-WEB.md), `web/wrangler.jsonc` |
| Database | **MongoDB Atlas** | — |

Payments are Razorpay, in **test mode** until section 9 says otherwise.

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

Each step depends on the one before it, mostly because of URLs: the API needs
the web origin for CORS, the web app needs the API origin, and Razorpay needs
the API origin for webhooks.

```
1. Atlas      — cluster, database user, network access
2. API        — deploy to Render, note its URL
3. Web        — deploy to Cloudflare with that API URL, note its URL
4. API        — set WEB_ORIGIN to the Cloudflare URL, redeploy
5. Razorpay   — point the webhook at the Render URL
6. Admin      — seed the admin account against production
7. Verify     — walk section 8
```

Steps 2 and 4 are both the API because CORS is circular: you cannot know the
web origin until the web app is deployed, and you cannot deploy the web app
without the API origin. Deploying the API twice is the simplest way out.

---

## 2. Atlas

1. Cluster: free tier (M0) is fine. Pick the region nearest your Render region
   (`render.yaml` uses Singapore).
2. **Database Access** → a user with *Read and write to any database*.
3. **Network Access** → allow `0.0.0.0/0`. Free Render services have no fixed
   outbound IP, so there is nothing narrower to allow. The database is still
   protected by its credentials — which is why section 0 matters.
4. Build the connection string and **include a database name**:

   ```
   mongodb+srv://<user>:<password>@<cluster>.mongodb.net/store?retryWrites=true&w=majority
                                                        ^^^^^^
   ```

   > **Known issue.** The current `MONGODB_URI` has no database name, so
   > everything lives in a database literally called `test`. Adding `/store`
   > points the app at an *empty* database — it is a move, not a rename. Either
   > do it now and re-seed (section 6), or use Atlas's *Migrate data* / `mongodump`
   > + `mongorestore` to copy `test` into `store` first. Doing it before real
   > customer orders exist is much cheaper than doing it after.

5. **Backups.** M0 has no automated backups. Take one before any migration:
   `mongodump --uri "<MONGODB_URI>" --out ./backup-$(date +%F)`.

---

## 3. API on Render

`render.yaml` is a blueprint — *New → Blueprint* and point it at the repo, or
create the service by hand with these settings:

| Setting | Value | Why |
| --- | --- | --- |
| Root Directory | **blank** (the repo root) | pnpm needs the workspace root to resolve `@store/shared` |
| Build Command | `pnpm install --frozen-lockfile && pnpm --filter @store/api build` | tsup bundles `@store/shared` in; it ships as raw TS and has no build of its own |
| Start Command | `node api/dist/server.js` | |
| Health Check Path | `/health` | |
| Node version | 20+ | `NODE_VERSION=20` |
| Plan | Free | see the caveats below |

`server.ts` already listens on `process.env.PORT`, and `app.ts` sets
`trust proxy`, without which every rate limit would meter Render's proxy
instead of the caller.

### Environment variables

Set these in the Render dashboard. **No real value belongs in the repo.**

| Variable | Production value | Required? |
| --- | --- | --- |
| `NODE_ENV` | `production` | **Yes.** Without it the error handler puts internal messages into 500 responses |
| `PORT` | *(injected by Render — do not set)* | — |
| `MONGODB_URI` | the Atlas string from section 2, **with the database name** | Yes — boot fails without it |
| `JWT_SECRET` | 32+ random chars, `openssl rand -base64 48` | Yes. Changing it signs everyone out |
| `JWT_EXPIRES_IN` | `7d` | defaults to `7d` |
| `WEB_ORIGIN` | the Cloudflare URL, e.g. `https://store-web.<sub>.workers.dev`. Several allowed, comma-separated. No trailing slash, no path | Yes in practice — otherwise the browser is blocked |
| `WEB_ORIGIN_PREVIEW_SUFFIX` | optional, see section 5 | No |
| `CLOUDINARY_CLOUD_NAME` / `_API_KEY` / `_API_SECRET` | from the Cloudinary dashboard | Only for admin image upload; without them `POST /admin/uploads` fails |
| `RESEND_API_KEY` | from Resend | Optional. Unset means emails are logged, not sent |
| `EMAIL_FROM` | a verified sender, e.g. `orders@yourdomain.in` | Needed for password-reset and support mail |
| `RAZORPAY_KEY_ID` | `rzp_test_…` until go-live | Yes |
| `RAZORPAY_KEY_SECRET` | the matching secret | Yes |
| `RAZORPAY_WEBHOOK_SECRET` | the string you set on the webhook (section 7) | Yes |
| `ADMIN_SEED_EMAIL` / `ADMIN_SEED_PASSWORD` | only while seeding (section 6), then clear | No |

Every required variable is validated by Zod at boot: a missing one kills the
process with a message naming it, rather than failing on the first request.
An **empty** variable counts as unset.

### Free plan caveats

- The service **sleeps after 15 minutes** of no traffic and takes about a
  minute to wake. The first webhook after an idle spell can time out. That is
  survivable only because Razorpay retries and `markOrderPaid` is idempotent —
  do not "optimise" either of those away.
- 750 instance-hours a month is almost exactly one service running
  continuously (744 hours in a 31-day month). **A second free service would
  exhaust the grant and suspend both.**
- A cold start also makes the first page load slow. The confirmation page
  waits 15 seconds for a `pending` order partly because of this.

---

## 4. Web on Cloudflare Workers

Full detail is in [`DEPLOY-WEB.md`](./DEPLOY-WEB.md). The part that catches
people:

**`VITE_*` variables are build-time.** Vite inlines them into the bundle, so
they must exist wherever `pnpm build` runs — your machine, CI, or Cloudflare
Workers Builds. Setting them as *runtime* variables in the Cloudflare dashboard
does nothing at all.

| Variable | Kind | Production value |
| --- | --- | --- |
| `VITE_API_URL` | build-time | the Render URL, e.g. `https://bulls-energy-api.onrender.com` |
| `VITE_SITE_URL` | build-time | the Worker's own URL or your custom domain — used for canonical and OG tags |
| `VITE_RAZORPAY_KEY_ID` | build-time | the **public** `rzp_test_…` key id. Never the secret |
| `API_URL_INTERNAL` | runtime | the Render URL. Read via `process.env` during SSR |

Deploy:

```bash
pnpm --filter @store/web exec wrangler login
# pick a real `name` in web/wrangler.jsonc — it becomes <name>.<sub>.workers.dev
export VITE_API_URL=https://… VITE_SITE_URL=https://… VITE_RAZORPAY_KEY_ID=rzp_test_…
pnpm --filter @store/web deploy
wrangler deploy --var API_URL_INTERNAL:https://…   # or set it in the dashboard
```

Then go back and set `WEB_ORIGIN` on Render to the Worker's URL.

---

## 5. CORS, and preview deployments

**CORS is the first thing that breaks, and it is silent.** A blocked request
looks like a network failure in the browser and logs nothing on the server. The
API prints its allowed origins on every boot — read the Render log before
debugging anything else.

`WEB_ORIGIN` is a comma-separated list of **exact** origins: scheme, host and
port, no path, no trailing slash. Trailing slashes are stripped anyway, because
it is such an easy thing to paste wrongly.

Preview deployments are a problem because every Cloudflare version gets its own
hostname, which cannot be listed in advance. `WEB_ORIGIN_PREVIEW_SUFFIX` allows
them by host suffix:

```
WEB_ORIGIN_PREVIEW_SUFFIX=-store-web.<your-subdomain>.workers.dev
```

A preview origin is allowed when it is **https** and its host ends with that
suffix. Keep the suffix narrow enough to name only your own worker in your own
account. A bare `.workers.dev` would let any site hosted on Cloudflare call
this API from a browser, so the API **refuses to start** if you set one of the
known shared domains. Leave it unset if you do not use previews.

---

## 6. Seeding production

The scripts are compiled into `dist`, so they run on a deployed instance where
`tsx` is not installed. Use the Render **Shell** tab, or run locally with
`MONGODB_URI` pointed at production.

```bash
node api/dist/scripts/seed-products.js   # the 24-product catalogue
node api/dist/scripts/seed-admin.js      # the admin account
```

`seed-admin` reads `ADMIN_SEED_EMAIL` and `ADMIN_SEED_PASSWORD` and upserts
that user with `role: 'admin'`. There is no admin signup route — this is the
only way an admin exists. Re-running it with a new password is how you rotate
one. **Clear both variables afterwards**; a live admin password sitting in the
environment is a liability.

> `node api/dist/scripts/migrate-paise-to-rupees.js` also exists, from the
> switch to whole rupees. A database seeded from current `main` is already in
> rupees and must **not** be migrated — the script refuses to double-convert,
> but there is no reason to run it on fresh data.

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

### Webhook

Dashboard → **Settings → Webhooks → Add New Webhook**:

- **URL** — `https://<your-render-url>/webhooks/razorpay`
- **Secret** — a long random string; the same value goes in
  `RAZORPAY_WEBHOOK_SECRET` on Render
- **Active events** — `payment.captured`, `order.paid`, `payment.failed`

Redeploy the API after changing the secret.

Check **Recent Deliveries** shows a `200`. If the webhook still points at a
dead ngrok URL from local testing, orders will sit `pending` even though the
customer paid — `/payments/verify` usually covers it, but the webhook is the
source of truth and the only thing that works when the customer closes the tab.

See [`payments.md`](./payments.md) for the whole flow and for local ngrok
testing.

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

```bash
curl https://<api>/health                 # {"data":{"status":"ok",...}}
curl https://<api>/products?pageSize=2    # real catalogue, prices in rupees
curl -s -o /dev/null -w '%{http_code}\n' \
  -H 'Origin: https://<web-origin>' https://<api>/products   # 200, not blocked
```

Then in a browser, on the deployed web app:

1. Landing and browse render products — **view source** and confirm they are in
   the initial HTML, not just after hydration. That proves SSR reached the API
   through `API_URL_INTERNAL`.
2. Sign up, sign out, sign back in.
3. Add to cart → checkout → pay with test card `4111 1111 1111 1111` (any
   future expiry, any CVV).
4. The confirmation page reaches "Thank you for your order", and the cart
   clears only then.
5. Razorpay → Recent Deliveries shows a `200`.
6. `/admin/login` with the seeded admin; products, users and orders all list.

---

## 9. Rolling back

**API (Render).** Dashboard → the service → **Events** → find the previous
deploy → *Rollback*. Or redeploy a specific commit from **Manual Deploy**.
Rollback does not revert environment variables — if the bad deploy came with an
env change, change it back by hand.

**Web (Cloudflare).** Workers → the worker → **Deployments** → previous version
→ *Rollback*. Remember that `VITE_*` values are baked into each build, so
rolling back the Worker also rolls back the API URL it calls.

**Database.** There is no rollback. Restore from the `mongodump` you took in
section 2. Migrations are the dangerous ones:
`migrate-paise-to-rupees.js --dry` prints what it would do and writes nothing —
always run that first.

**Order of a bad release:** roll the web app back first (it is instant and
user-facing), then the API. Rolling the API back while the old web bundle is
live is the combination most likely to produce a contract mismatch.

---

## 10. Still open before launch

1. **Rotate the leaked Atlas and JWT credentials** (section 0).
2. **`MONGODB_URI` has no database name** — everything is in `test` (section 2).
3. **Policy pages are placeholders** — blocks Razorpay live activation (section 7).
4. **Cloudinary has never run for real.** Every test mocks it. Upload one image
   through the admin product form against production to prove it works.
5. **Delete the development accounts and orders** (section 6).
6. **Confirm `NODE_ENV=production` on Render** — otherwise 500 responses leak
   internal error messages.
7. No monitoring, no uptime check, no Atlas backup schedule. Phase 5.
