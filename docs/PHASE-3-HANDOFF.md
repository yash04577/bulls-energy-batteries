# PHASE-3-HANDOFF.md — connect and deploy, for whoever picks up Phase 4

Read `CLAUDE.md` first. The earlier handoffs still hold for their own layers:
`docs/PROGRESS.md` for the web app's structure, `docs/PHASE-2-HANDOFF.md` for
the API. This file covers Phase 3: wiring the two together, taking real
payments, and getting both onto a custom domain.

**Status:** Phase 3 is **complete, dev-only scope.** Tasks 3.1–3.3 are done.
Task 3.4 delivered the dev environment; the production deploy is **deliberately
deferred** — the owner chose to carry it forward (likely alongside Phase 5
go-live) rather than block Phase 4 on it. `docs/deploy.md` §1 is still the
checklist for whenever it happens.

| | URL | State |
| --- | --- | --- |
| Dev web | <https://dev.bullsenergylithium.com> | **live** — SSR, SEO and JSON-LD all verified |
| Dev API | <https://api-dev.bullsenergylithium.com> | **live** — but see open issue 1 |
| Prod web | `bullsenergylithium.com` | not created, deferred |
| Prod API | `api.bullsenergylithium.com` | not created, deferred |

`pnpm typecheck`, `pnpm lint`, `pnpm build` and **188 tests** pass.

---

## 1. What changed

### Task 3.1 — the web app talks to the real API

All six services in `web/src/services/` now call `lib/api-client.ts`, the one
`fetch` call site in the app. `mock-db.ts` and `mock-utils.ts` are gone, as are
`setMockCurrentUser` / `userIdFromMockToken`. `web/src/mocks/` survives on disk
for future tests, but nothing imports it, so it is tree-shaken out of the
bundle — which closed an open issue from Phase 1.

`orderService.create/list/getById` lost their `userId` argument: the API reads
the user from the JWT.

### Task 3.2 — real Razorpay Checkout

`lib/razorpay.ts` loads `checkout.js` lazily, from the checkout flow only.
`paymentService.openCheckout` wraps the modal and distinguishes **dismissed**
from **failed**, because those mean different things to a customer.

**The retry decision the Phase 2 handoff asked for: the endpoint was added.**
`GET /orders/:id/payment` (route 16a) reopens Checkout for an order that was
created but never paid, **reusing** its existing `razorpayOrderId` so the retry
lands on the Razorpay order the webhook already knows about. Without it,
`POST /orders` would create a second order and strand the first forever. It is
also what finally produces `ORDER_NOT_PAYABLE`, which had been declared and
never returned.

Two places use it: the checkout page resumes the order it just created, and a
`pending` order offers a "Pay" button on its detail page — which is how an
order survives a reload mid-payment.

The confirmation page polls while `pending` for 15 seconds, and **the cart is
cleared there and nowhere else**, only once the order actually reads `paid`.
`lib/checkout-session.ts` keeps an old or shared confirmation link from wiping
an unrelated cart.

### Money is now whole rupees, not paise

A deliberate reversal of the original rule. `₹499` is `499` everywhere — DB,
API, state, URLs. `rupeesSchema` is still an **integer**: money as a float
drifts, so the store cannot price anything at ₹499.50. `web/src/lib/format.ts`
no longer converts anything.

**Razorpay is the one exception and it is not ours to make.** It takes paise,
so there are exactly two conversion points, both named in CLAUDE.md section 5:
`createRazorpayOrder` on the API, and the Checkout modal options in
`web/src/lib/razorpay.ts`. The second one was a real bug caught in testing —
passing rupees would have shown a customer ₹9.98 for a ₹998 order.

`api/src/scripts/migrate-paise-to-rupees.ts` converted the live data (52 values
across 24 products and 12 orders). **It is now dead code** — a freshly seeded
database is already in rupees. Safe to delete.

### Task 3.3 / 3.4 — two environments on a custom domain

| | Production | Dev |
| --- | --- | --- |
| Web Worker | `store-web` | `store-web-dev` |
| API (Render) | paid `starter` | free |
| Database | `store` | `store-dev` |

Only one free Render service is viable: the 750 instance-hour grant is almost
exactly one service running continuously, so a *second* free one suspends both.
That is why production is paid, not a preference.

`web/wrangler.jsonc` has an `env.production` and an `env.dev` block, each with
its own Worker name, custom domain and `API_URL_INTERNAL`. Deploy with
`pnpm run deploy:dev` / `deploy:prod` — each sets `CLOUDFLARE_ENV` **and** the
Vite `--mode` together, so a bundle cannot reach the wrong domain.

`docs/deploy.md` is the full checklist. `render.yaml` defines both API services.

---

## 2. Bugs found and fixed along the way

Worth knowing, because each was invisible until something specific was tried:

1. **`RequireAuth` redirect loop.** `href` was both a dependency of the
   redirect effect and changed by it, so each pass wrapped the previous login
   URL in a new `?redirect=`. The parameter grew exponentially until React
   threw "Maximum update depth exceeded", and signing in then "redirected" to
   that garbage URL — i.e. back to `/login`.
2. **A signed-in user loading a guarded page was bounced to login.** On the
   first client render the token snapshot is still the server's `null`, and the
   guard read that as "signed out". `auth-storage.ts` now distinguishes *not
   read yet* from *signed out*.
3. **A transient `/auth/me` failure signed you out.** Any error did — a 429, a
   dropped connection. Only a real 401 does now.
4. **`/auth/me` was behind the credential rate limiter** though it runs on
   every page load. A dozen reloads locked you out, and since the limiter
   counts by IP, everyone behind one office or mobile NAT shared the budget.
5. **Blank "optional" phone was rejected.** A blank input posts `''`, which
   failed the phone regex, so a field labelled optional refused to be empty.
   `optionalPhoneSchema` treats blank as absent.
6. **Hydration mismatch on every product page.** The related-products query was
   prefetched without being awaited; against mocks it never resolved in time,
   but the real API sometimes wins the race, making SSR output
   nondeterministic. Related is now client-fetched.
7. **A malformed `VITE_SITE_URL` silently destroyed all SEO.** `new URL()`
   threw inside `absoluteUrl()`, which is called from every public route's
   `head()` — so the throw took down the *whole* head, and every page fell back
   to the generic site title with no OG tags or JSON-LD. It now degrades to a
   relative URL with a warning.

---

## 3. Gotchas

- **`VITE_*` are build-time.** Vite inlines them, so they must exist wherever
  `vite build` runs. Setting one in the Cloudflare dashboard does nothing.
  `API_URL_INTERNAL` is the opposite — runtime, from `env.<name>.vars`.
- **Never run a bare `wrangler deploy`.** The build bakes `wrangler.jsonc`'s
  local `vars` into `dist/server/wrangler.json`, so a bare deploy ships
  `API_URL_INTERNAL: http://localhost:4000` and every SSR page fails. Use the
  `deploy:dev` / `deploy:prod` scripts.
- **`pnpm build` is pinned to `--mode local`** on purpose. Left on the default
  it would load `.env.production` and bake live URLs into a bundle meant for
  preview.
- **pnpm 11 requires Node ≥ 22.13** (it loads `node:sqlite`). `NODE_VERSION=20`
  on Render fails before installing a single package. `engines.node` now says
  `>=22.13` so the gap is caught locally.
- **Render CNAMEs must be grey-cloud (DNS only).** Render terminates its own
  TLS; proxying adds a hop that can rewrite the body and break the webhook's
  raw-body signature. The Worker domains *are* proxied, which is why Cloudflare
  SSL/TLS must be `Full (strict)`.
- **Two Cloudflare accounts exist on this machine.** The old one
  (`yash@prolytech.com`, id `1d268740…`) still owns the orphaned
  `store-web.yash-1d2.workers.dev`. `wrangler whoami` before deploying, or pin
  `account_id` in `wrangler.jsonc`.
- **`VITE_RAZORPAY_KEY_ID` is unused.** Nothing reads it; the key comes from
  the `POST /orders` response. It is still listed in `.env.example`.

---

## 4. Open issues, in priority order

1. **The dev API is reading the production database.** Its `MONGODB_URI` has no
   database name, so it lands in the old `test` database — `GET /products`
   returns the 23 live products instead of 0. **Dev orders, dev signups and any
   product deleted from the dev admin panel hit live data.** Fix: add
   `/store-dev` before the `?`. The owner is aware and chose to defer it.
2. **The leaked credentials are still in git history.** `api/.env.example` held
   the real Atlas password and `JWT_SECRET` and was pushed in `d738bfd`. The
   file is sanitised now, but history is not — and rotation has not been
   confirmed. Section 0 of `docs/deploy.md` has the steps.
3. **Production does not exist — deferred, not blocking.** No apex Worker, no
   `api.` service, no `store` database wiring, no production Razorpay webhook.
   This is a deliberate choice to carry the production deploy forward (likely
   folded into Phase 5 go-live) rather than treat it as unfinished Phase 3
   work. `docs/deploy.md` §1 is the order whenever it happens; dev is proof the
   path works.
4. **No Razorpay webhook points at the dev API yet.** Until one does, dev
   orders only complete via `/payments/verify`, so the "customer closes the tab"
   path is untested in a deployed environment. Each environment needs its own
   webhook *and its own secret*.
5. **Policy pages are placeholders.** `/terms`, `/privacy`, `/refund-policy`,
   `/shipping-policy` and `/contact` carry a visible TODO banner. Razorpay
   reviews these before activating a live account, so they block go-live.
6. **Cloudinary has never run for real.** Every test mocks it. One upload
   through the dev admin product form would close it.
7. **`NODE_VERSION` is unset on Render**, so it floats on whatever Render
   defaults to (Node 26 today) while local is 22.20. `render.yaml` says 22;
   the live service disagrees.
8. **Old infrastructure still running:** the `bulls-energy-batteries` free
   Render service and the `store-web` Worker on the old Cloudflare account.
9. **Development accounts in the live database** — `smoke-test-*`,
   `deploy-check-*`, `harness-*`, `phase3-verify-*`, `repro-*`, `pay-*`,
   `paths-*`, `rupee-*` and their orders. They appear in the admin panel as
   real customers. `docs/deploy.md` §6 has a mongosh snippet.
10. `migrate-paise-to-rupees.ts` is dead code. `VITE_RAZORPAY_KEY_ID` is dead
    config.

---

## 5. Starting Phase 4

Phase 4 is the manual testing pass (`PROMPTS.md` task 4.1) and failure-case
tests. Two things to settle first:

- **Fix open issue 1 before testing anything.** The whole point of task 4.1 is
  placing orders, uploading images and exercising the admin panel on a deployed
  site. Doing that against the production database makes the test data
  indistinguishable from real data.
- **Test on dev — decided.** Production doesn't exist yet (deferred, see open
  issue 3), so Phase 4's manual testing pass runs entirely against
  `dev.bullsenergylithium.com`. Re-run a smoke test once production is deployed.

Keep the bug list in `BUGS.md` as task 4.1 asks: what you did, what you
expected, what happened.

Playwright was used during Phase 3 to reproduce the auth and payment bugs in a
real browser — installed in a scratch directory, not as a project dependency.
If Phase 4 wants repeatable browser tests, that is the decision to make
deliberately rather than inherit.
