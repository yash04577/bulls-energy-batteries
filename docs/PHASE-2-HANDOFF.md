# PHASE-2-HANDOFF.md — the backend, for whoever picks up Phase 3

Read `CLAUDE.md` first, then `docs/PROGRESS.md` — that one is the Phase 1
handoff and still describes the **web** app, which Phase 3 is about to rewire.
This file covers the **API**: what it does, the decisions behind it, and what
the frontend has to match.

> **Phase 3 is done bar production deploy.** See `docs/PHASE-3-HANDOFF.md`.
> Note money is now **whole rupees**, not the paise this file describes.

**Status:** Phase 2 complete. All 30 routes in `shared/API.md` are implemented
and tested. `pnpm typecheck`, `pnpm lint`, `pnpm build` and 168 tests pass.
The API is deployed and a real test-mode payment has been taken through it end
to end.

**Live API:** <https://bulls-energy-batteries.onrender.com>

---

## 1. What exists

```
api/src/
├── config/      env (Zod, fail-fast), db (connect + ensureIndexes), logger (pino)
├── controllers/ one per area: auth, profile, product, order, payment,
│                admin-product, admin-user, admin-order, support
├── middleware/  require-auth, validate, rate-limit, upload, error-handler
├── models/      User, Product, Order, SupportMessage, ResetToken + toApi* mappers
├── routes/      one router per area, mounted in app.ts
├── services/    razorpay, payment-service, cloudinary, email
├── scripts/     seed-admin, seed-products (+ the 24-product catalogue)
├── test/        global-setup, setup, helpers
└── utils/       app-error, async-handler, jwt, password, query
```

| Also | Where |
| --- | --- |
| Request collection, all 30 routes + error paths | `api/requests/*.http` |
| Manual Razorpay checkout harness | `api/requests/checkout.html` |
| Payment flow and ngrok/test-card walkthrough | `docs/payments.md` |

**Tests:** Vitest + supertest + mongodb-memory-server. One in-memory Mongo for
the whole run; each worker gets its own database inside it. `pnpm --filter
@store/api test`, or `test:coverage`. Auth is at 92.6% of statements, payments
at 92.9%.

---

## 2. Decisions the frontend needs to know

### Money and totals
Whole integer rupees everywhere (changed from paise after Phase 3.2 — see
CLAUDE.md section 5; Razorpay still takes paise, converted in
`createRazorpayOrder` alone). `POST /orders` accepts **only**
`{ productId, quantity }[]` and an address — there is no price field in the
request schema, and the amount is recomputed from database prices regardless.
Whatever the cart shows is a preview; the order's `amount` is the server's
number. No shipping, no discounts.

### Auth
One JWT, 7 days, `Authorization: Bearer <token>`. `requireAuth` re-reads the
user from the database on **every** request rather than trusting the token, so
a deleted account or a changed role takes effect immediately. A forged token
claiming `role: admin` gets a 403.

Missing, malformed and expired tokens are all a flat `401 UNAUTHORIZED` — that
is the single signal the web client should watch to sign a user out.

### Things that are 404 on purpose
- Another user's order (`GET /orders/:id`) — so ids cannot be probed.
- An inactive product by slug — it should look like it never existed.
- A **mistyped** product slug — not a validation error, because a product URL
  gets mistyped and followed from stale links, and both mean the same thing.

### Products
- `GET /products` shows active products only; out-of-stock ones still appear
  and still have a page, they just cannot be ordered.
- `q` searches the Mongo **text index** on name + description.
- `?ids=a,b,c` resolves cart lines in one request, **returned in the order
  asked for**. Ids that no longer resolve are omitted rather than erroring —
  that is how a deleted or deactivated product leaves a stale cart.
- `GET /admin/products` is different: it includes inactive products, and its
  `q` is a substring match across name, slug and category, so "18650" matches
  mid-word.

### Addresses
The first address saved becomes the default whatever was asked for. Promoting
one clears the others. Deleting the default promotes another. All four routes
return the **whole updated User**.

### Orders
`pending → paid → shipped → delivered`, plus `cancelled`, `failed`,
`refunded`. An admin may only make the moves in
`ADMIN_ORDER_STATUS_TRANSITIONS`, which is the same map the admin dropdown is
built from. **An admin can never set `paid` or `failed`** — only the payment
flow does.

### Status codes
`201` on signup, create-product, create-order, support **and
`POST /admin/uploads`**. `200` everywhere else. The webhook answers
`{"received": true}`, which is the one response in the API that is not in the
`{ data }` envelope.

---

## 3. Connecting the web app (task 3.1)

`web/src/lib/api-client.ts` was written in Phase 1 and is still unused. It
already does base URL selection, the Bearer header, envelope parsing into a
typed `ApiError`, and sign-out on 401.

**Only the bodies of `web/src/services/*` change.** Every signature is already
final, with one exception:

> `orderService.list/getById/create` take a `userId` argument today. **That
> argument disappears** — the API reads the user from the JWT.

**Delete when the real calls land:** `services/mock-db.ts`,
`services/mock-utils.ts`, `paymentService.simulateCheckout`, and the
`setMockCurrentUser` / `userIdFromMockToken` helpers in `auth-service.ts`
(plus their call in `hooks/use-auth.tsx`).

**CORS will be the first thing that breaks.** `WEB_ORIGIN` on the API must
contain the web app's origin — scheme, host and port, no path, no trailing
slash. Several are allowed, comma-separated. The API logs its allowed origins
on every boot, so check the Render log before debugging anything else. A
blocked request looks like a network failure in the browser and logs nothing
on the server.

**SSR only for public pages.** The token lives in localStorage, so the server
cannot see it. Landing, browse, product detail and the static pages can render
on the server via `API_URL_INTERNAL`; anything authenticated fetches on the
client.

---

## 4. Razorpay on the frontend (task 3.2)

There is no hosted redirect URL as with Stripe. Razorpay Checkout is a
JavaScript modal (`checkout.js`) that opens over our own page.

`api/requests/checkout.html` is a working reference implementation of the whole
flow — read it before writing the real one. Serve it from the origin in
`WEB_ORIGIN` and it will take a real test payment.

```
POST /orders           → { orderId, razorpayOrderId, amount, currency, keyId }
open Checkout          → key + order_id + amount from that response
on success             → POST /payments/verify with the three razorpay_* fields
then                   → poll GET /orders/:id until it leaves `pending`
```

Polling matters: `/payments/verify` is the fast path, but the **webhook is the
source of truth** and may be what actually completes the order. Clear the cart
only once the order reads `paid`.

### What Phase 3.2 decided about retrying

A dismissed Checkout leaves the order `pending`, and `POST /orders` would have
created a second one and stranded the first. **Task 3.2 added the endpoint**,
route **16a** `GET /orders/:id/payment` — see `shared/API.md`.

It returns the same shape as route 14 and **reuses** the existing
`razorpayOrderId`, so a retry lands on the Razorpay order the webhook already
knows about and the amount stays the one computed from DB prices. "Payable"
means `pending` or `failed`, shared with `markOrderPaid` through `isPayable()`
so the two cannot drift; anything else is `409 ORDER_NOT_PAYABLE` — which is
what finally produces that error code (it used to be declared and never
returned).

Two places use it: the checkout page resumes the order it just created rather
than placing another, and an order that is still `pending` offers a "Pay"
button on its detail page, which is how an order survives a reload mid-payment.

---

## 5. Deployment (tasks 3.3 / 3.4)

The API is already on Render. Settings used:

| Setting | Value |
| --- | --- |
| Root Directory | *blank* — pnpm needs the workspace root |
| Build Command | `pnpm install --frozen-lockfile && pnpm --filter @store/api build` |
| Start Command | `node api/dist/server.js` |
| Health Check Path | `/health` |
| Instance Type | Free |

**Free tier behaviour that matters:** the service sleeps after 15 minutes
without traffic and takes about a minute to wake. The first webhook after an
idle spell can time out — survivable only because Razorpay retries and
`markOrderPaid` is idempotent. 750 instance-hours a month is almost exactly one
service running continuously (744 hours in a 31-day month), so a second free
service would exhaust the grant and suspend both.

Atlas Network Access needs `0.0.0.0/0`: free Render services have no fixed
outbound IP.

The web app is configured for **Cloudflare Workers**, not Vercel as
`PROMPTS.md` assumes — see `docs/DEPLOY-WEB.md`. That was a Phase 1 decision.
When it deploys, `WEB_ORIGIN` on Render must be updated to its URL.

---

## 6. Open issues

Nothing is known-broken. These are the loose ends, roughly in priority order.

1. **`MONGODB_URI` has no database name**, so everything lives in a database
   literally called `test`. Still open — `docs/deploy.md` section 2 has the
   steps, including that adding `/store` points at an *empty* database and so
   needs a data copy, not just an edit.
2. **Cloudinary upload has never run for real.** Still open after 3.1: the
   admin product form now posts a real multipart request to
   `POST /admin/uploads`, and the field name and response shape are pinned by
   `api/src/test/web-contract.test.ts`, but Cloudinary itself is mocked there
   too, so no actual file has yet reached the CDN. Closing it needs one real
   upload — `api/requests/admin.http` request 24, or the admin product form
   against a signed-in admin.
3. **`NODE_ENV=production` on Render is unconfirmed.** Without it the error
   handler puts internal error messages into 500 responses. `render.yaml` now
   sets it, so a blueprint deploy is covered; a hand-made service is not.
4. **Test data in the live database** — users matching `smoke-test-*`,
   `deploy-check-*` and `harness-*@example.com`, and their orders. They will
   show up in the admin panel as real customers.
5. **Confirm the Razorpay webhook points at Render**, not at a dead ngrok URL,
   with `payment.captured`, `order.paid` and `payment.failed` selected. The
   dashboard's Recent Deliveries panel should show a 200. See `docs/deploy.md`
   section 7.
6. **Policy pages are still placeholders** (`/terms`, `/privacy`,
   `/refund-policy`, `/contact`). Razorpay reviews these before activating a
   live account, so they block go-live, not Phase 3.
7. `adminOrderListQuerySchema` defaults `pageSize` to 10 while admin products
   and users default to 20. No effect today — the UI always sends an explicit
   value — but it is a trap.
8. ~~`ORDER_NOT_PAYABLE` is in `API_ERROR_CODES` and never produced.~~ Closed
   by task 3.2: route **16a** returns it for an order that can no longer be
   paid for. `/payments/verify` still answers 200 with the current status.

---

## 7. Gotchas

- **An empty env var counts as unset.** `.env` files are full of `FOO=`
  placeholders, and dotenv turns those into empty strings; without this they
  shadow defaults instead of falling back to them.
- **Index builds are asynchronous.** Mongoose starts them in the background
  and does not wait, and a unique index that is still building constrains
  nothing. `ensureIndexes()` is called before the server listens, before the
  seeds write, and in the test setup. Do not remove those calls.
- **The webhook's `express.raw` must stay mounted before `express.json()`** in
  `app.ts`. The signature covers the exact bytes received; parsing and
  re-serialising would change spacing and key order and every signature would
  fail.
- **`markOrderPaid` is the only place an order becomes paid.** Both
  `/payments/verify` and the webhook go through it. Keep it that way — it is
  what stops the two paths drifting apart.
- **An order is payable from `pending` or `failed`.** Razorpay fires
  `payment.failed` per *attempt*, and customers retry on the same order. If a
  declined first attempt locked it, a successful retry would take their money
  and leave the order unpaid.
- **`passwordHash` is `select: false`.** Password-checking paths must ask for
  it with `.select('+passwordHash')`.
- **Mounting a router at the app root means `router.use(mw)` runs for every
  request**, not just that router's paths. The auth rate limiter was metering
  the whole API this way. Always give `use` a path.
- **Admin search runs `q` as a regex**, so it is escaped. Without that, `c++`
  is a syntax error and `(a|b){1000}` pins a CPU.
