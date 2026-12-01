# PROGRESS.md — handoff after Phase 1

> **Phase 2 is done.** The backend handoff is `docs/PHASE-2-HANDOFF.md`. This
> file is still the reference for the **web** app, which Phase 3 rewires.

For whoever picks up **Phase 2 (backend)**. Read `CLAUDE.md` first; this covers
what already exists, why it is shaped the way it is, and what the API has to
match.

**Status:** Phase 1 complete. The whole UI works end to end on mock data.
`pnpm typecheck`, `pnpm lint` and `pnpm build` all pass.
Nothing of the API exists yet beyond a `/health` skeleton.

---

## 1. What exists

### Repo

```
shared/   @store/shared — Zod schemas + types + API.md. Raw TS, no build step.
api/      Express skeleton: app.ts/server.ts split, /health, Zod env, pino.
web/      TanStack Start app. All of Phase 1 lives here.
docs/     phase-1-checklist.md (every screen + how to reach it), this file.
```

### Screens

All built and working on mocks. `docs/phase-1-checklist.md` has the URL and
login for each.

| Area    | Screens                                                                                                                  |
| ------- | ------------------------------------------------------------------------------------------------------------------------ |
| Public  | Landing, Browse (search/filter/sort/pagination), Product detail, Support, Contact, Terms, Privacy, Refund, Shipping, 404 |
| Auth    | Login, Signup, Forgot password, Reset password                                                                           |
| Account | Cart, Checkout, Order confirmation, Order history, Order detail, Profile                                                 |
| Admin   | Login, Dashboard, Products (+ new/edit), Users, Orders (+ detail)                                                        |

### What the API does **not** have to provide

- **Cart** — lives entirely in `localStorage`. There is no server-side cart in
  the MVP. At checkout the client sends only `{ productId, quantity }[]`.
- **Newsletter signup** on the landing page — no backend, acknowledges only.

---

## 2. Key decisions

### Money

Whole integer **rupees** everywhere — DB, API, frontend state, URL search
params. (This was integer paise until the unit change after Phase 3.2.)
`web/src/lib/format.ts` only formats now — `formatPrice` adds the symbol and
the Indian digit grouping, `priceToDecimalString` writes `"899.00"` for
JSON-LD. There is no unit conversion left in the web app at all. The single
`* 100` in the whole system is in `api/src/services/razorpay.ts`, because
Razorpay's API takes paise; a repo grep for `/ 100` or `* 100` anywhere else
means something has drifted.

**There is no shipping charge and no discounts.** An order's `amount` is
exactly the sum of its items. Delivery is arranged manually outside the app.
This was a deliberate change from the original brief — `CLAUDE.md`, `PROMPTS.md`
and `API.md` were all updated to match, so do not reintroduce a shipping rule.

**Stock is a boolean**, `Product.inStock`. There are no stock counts, so
nothing is decremented on payment and there is no stock race to guard. The only
availability check is at order creation. The `paid_out_of_stock` status was
removed for the same reason.

### Libraries beyond CLAUDE.md section 3

| Package                                  | Why                                                                                                                                                  |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@tanstack/react-router-ssr-query`       | Dehydrates the query cache into the SSR payload. Without it, loaders warm the cache server-side but the client refetches everything after hydration. |
| `@tanstack/router-cli` (dev)             | `tsr generate`, so `routeTree.gen.ts` can stay gitignored and still be regenerated before typecheck.                                                 |
| `react-hook-form`, `@hookform/resolvers` | Named in CLAUDE.md section 3; listed here for completeness.                                                                                          |

### Route structure

File-based, grouped by **layout boundary**, not by audience:

```
routes/
├── (consumer)/   header + footer      → /, /products, /cart, /orders, /terms …
├── (auth)/       centred card, noindex → /login, /signup, /forgot-password …
├── admin/        guard + sidebar       → /admin, /admin/products …
└── admin_/login  escapes the guard     → /admin/login
```

- Parenthesised folders are invisible in URLs but **can host a layout** via
  `route.tsx`. That is why `(consumer)` works without an underscore prefix.
- `admin` is a real path segment because `/admin/*` needs it in the URL.
- `admin_/` has a trailing underscore so `/admin/login` opts out of the admin
  guard — otherwise signing in would redirect to itself forever.
- Every page is `folder/index.tsx`.
- `web/src/routeTree.gen.ts` is **generated and gitignored**. `pnpm typecheck`
  runs `tsr generate` first, so a fresh clone works.

### Search params are parsed as plain strings

`src/router.tsx` sets `parseSearch`/`stringifySearch` to identity. The router's
default parser JSON-parses each value, so `?q=18650` arrived as the **number**
18650 and a numeric-looking search was silently dropped, then 307-redirected to
`?q=%2218650%22`. On a lithium store those are the most common searches.
Consequence: **every `validateSearch` must coerce, not type-check** — `Number(…)`
for numbers, `String(…)` for text.

### Services and mocks

```
components → hooks/TanStack Query → web/src/services/* → web/src/mocks/*
```

- **No component calls `fetch`.** The only call site is `src/lib/api-client.ts`.
- **Only services import mocks.** Components never do.
- `src/services/mock-db.ts` is a mutable in-memory copy of the fixtures, so
  Phase 1 writes (placing an order, editing a product, saving an address) are
  visible on the next read. **It resets on reload.**
- Every service method already has its **final signature**. Phase 3 replaces
  only the bodies.

`src/lib/api-client.ts` is written and unused: base URL from `VITE_API_URL`
(browser) or `API_URL_INTERNAL` (SSR), Bearer token from localStorage,
`{ data }` / `{ error }` envelope parsing into a typed `ApiError`, and a 401
handler that signs the user out.

**Delete in Phase 3:** `services/mock-db.ts`, `services/mock-utils.ts`,
`paymentService.simulateCheckout`, and the `setMockCurrentUser` /
`userIdFromMockToken` helpers in `auth-service.ts` (plus their call in
`hooks/use-auth.tsx`).

### Auth and cart state

Both read browser storage through **`useSyncExternalStore`**, not state
hydrated in an effect. localStorage does not exist during SSR, so the server
snapshot is empty and the client snapshot is real; `useSyncExternalStore`
handles that swap without a hydration mismatch. `eslint-plugin-react-hooks` v7
rejects the effect-based version outright, so do not "simplify" it back.

- **Auth** (`hooks/use-auth.tsx`) — `AuthProvider` holds the single JWT in
  `localStorage` under `store.auth.token`, with a cached user for first paint.
  `status` is `loading | authenticated | anonymous`; the stored token is
  verified against `/auth/me` in an effect whose every `setState` is async.
- **Cart** (`lib/cart-store.ts`) — a plain module store, **no provider**. Key
  `store.cart`, value `{ productId, quantity }[]`. Malformed data is discarded
  rather than thrown. Syncs across tabs via the `storage` event.
- **Route guards** (`components/RequireAuth.tsx`) run as a component, not in
  `beforeLoad`, because the token is only readable after hydration. They are
  **UX only** — the API's `requireAuth`/`requireAdmin` middleware is the real
  boundary, and does not exist yet.

---

## 3. What the backend must match

`shared/API.md` is the contract — 30 routes. Below is only what is easy to get
wrong or is not obvious from the schemas.

### Signatures the UI already calls

`orderService.list/getById/create` take a `userId` argument today. **That
argument disappears in Phase 3** — the real API reads the user from the JWT.
Everything else keeps its signature exactly.

### Query params the UI actually sends

| Route                 | Params                                                              | Notes                                                                                                                      |
| --------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `GET /products`       | `q`, `category`, `minPrice`, `maxPrice`, `sort`, `page`, `pageSize` | Prices in **rupees**. `sort` ∈ `newest\|price_asc\|price_desc\|name_asc`. Browse uses `pageSize=12`.                        |
| `GET /products`       | `ids`                                                               | Comma-separated. The cart resolves all its lines in one request. Other filters ignored; missing ids omitted, not an error. |
| `GET /products`       | `sort=newest&pageSize=8`                                            | Landing "new arrivals".                                                                                                    |
| `GET /products`       | `category=…&pageSize=5`                                             | Product page "related" rail; the UI drops the current product itself.                                                      |
| `GET /orders`         | `status?`, `page`, `pageSize=10`                                    |                                                                                                                            |
| `GET /admin/products` | `q`, `page`, `pageSize=20`                                          | `q` matches name, slug **and** category. Must include inactive products.                                                   |
| `GET /admin/users`    | `q`, `page`, `pageSize=20`                                          | `q` matches name or email.                                                                                                 |
| `GET /admin/orders`   | `q`, `status?`, `page`, `pageSize=20`                               | `q` matches order id **or** customer email.                                                                                |

### Response shapes the UI depends on

- Success `{ data }`; paginated `{ data, page, pageSize, total }`; errors
  `{ error: { code, message, details? } }`. The UI maps `code` to friendly copy
  in `lib/api-error.ts` — **unknown codes fall back to a generic message**, so
  add new ones to `API_ERROR_CODES` in shared.
- **Profile and address routes return the whole updated `User`**, not just the
  address. The client replaces its cached user wholesale.
- `AdminUser` = `User` + `orderCount`. `AdminOrder` = `Order` + `user`
  (`{ id, name, email }` or `null` for a deleted account).
- **Never return `passwordHash`.** The UI asserts it is absent in its checks.
- `GET /admin/products/:id` must return **inactive** products, unlike
  `GET /products/:slug`.

### Behaviours the UI relies on

- **404, not 403**, for another user's order and for an inactive product, so
  ids and slugs cannot be probed.
- `POST /auth/forgot-password` returns the **same body** whether or not the
  email exists.
- `POST /orders` ignores any price or total in the request and computes
  `amount` from DB prices. The UI's displayed total is a preview only.
- Order **status transitions** must be validated against
  `ADMIN_ORDER_STATUS_TRANSITIONS` in `@store/shared` — the admin dropdown is
  built from the same map, so the two cannot disagree. An admin can never set
  `paid` or `failed`; only the payment flow does.
- `POST /admin/uploads`: images only, 5MB max, returns `{ url, publicId }`.

### Mock behaviours to replace, not reproduce

These exist only to make Phase 1 clickable:

| Mock                                                                      | Real behaviour                                                |
| ------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Only `user@test.com` / `admin@test.com` sign in, any password             | bcrypt check against the DB                                   |
| Token `expired` → `TOKEN_EXPIRED`; token under 8 chars → `INVALID_TOKEN`  | hashed single-use token, 30-minute expiry                     |
| Current password `wrongpassword` → `INVALID_CREDENTIALS`                  | bcrypt compare                                                |
| `paymentService.simulateCheckout` waits 1.5s and returns a fake signature | real Razorpay Checkout + HMAC verification (Phase 3 task 3.2) |
| Uploads return a `picsum.photos` URL                                      | Cloudinary                                                    |

### Seeding

`web/src/mocks/products.ts` holds the 24-product catalogue across 4 categories
(Lithium Cells, Battery Packs, Chargers, BMS & Accessories). Phase 2's
`seed:products` should load the same data so the UI looks identical against a
real DB. The fixtures deliberately include 2 out-of-stock, 1 inactive, 4
discounted and 16 multi-image products, and orders covering all 7 statuses.

---

## 4. Known issues and what is incomplete

Nothing is known-broken. These are the open ends:

1. **Policy pages are placeholders.** `/terms`, `/privacy`, `/refund-policy`,
   `/shipping-policy` and `/contact` carry real prose written for this business
   behind a red "TODO: replace with real policy" banner, plus `TODO` markers for
   the registered address, phone and support email on `/contact`. **Razorpay
   reviews these before live activation.**
2. **Mock writes reset on reload** — new products, orders, addresses and signups
   live in memory. The cart is the exception (localStorage).
3. ~~**Mock data is still in the production bundle.**~~ Closed by task 3.1:
   the services now call the API, nothing imports `web/src/mocks` any more, so
   the fixtures are tree-shaken out. They are kept on disk for future tests.
4. **360px rendering was audited in code, not in a browser.** Overflow sources
   were checked and the one real offender (`Pagination`) fixed, but a human has
   not looked at it on a device.
5. **No tests anywhere yet.** `pnpm test` is a no-op. Vitest arrives in Phase 2.
   Phase 1 was verified with throwaway scripts, not a committed suite — the
   checks in `docs/phase-1-checklist.md` are the manual equivalent.
6. **`listRelated` is naive** — same category, first N, no relevance ranking.

### Contract changes made during Phase 1

Worth knowing because they are departures from the original brief:

- Shipping removed entirely; `Order` has `amount` only (no `subtotal`/`shipping`).
- `Product.stock: number` → `inStock: boolean`; `paid_out_of_stock` status gone.
- `ProductListQuery` gained `ids`, for cart resolution.
- `GET /admin/products/:id` added — the edit screen needs it and it was missing
  from API.md.
- `emailSchema` normalises **before** validating: in Zod 4 the format check runs
  ahead of `.trim()`/`.toLowerCase()`, so a pasted `" Foo@Bar.com "` was being
  rejected instead of cleaned.

---

## 5. Gotchas worth knowing before you start

- **A Zod `.default()` makes a schema's input and output types differ.**
  `addressInputSchema` has `.default('India')` on `country`, so forms need
  `useForm<z.input<typeof schema>, unknown, Output>`. Any future form over a
  schema with defaults will hit this.
- **`react-hook-form`'s `watch()` is rejected by the React Compiler lint** — it
  returns a fresh function that cannot be memoized. Use `useWatch`.
- **Never `setState` synchronously in an effect** — `react-hooks` v7 errors on
  it. Use `useSyncExternalStore` for external state, or a `key` to remount.
- **Radix `SelectValue` renders empty during SSR.** Pass explicit children or
  the control is blank in the server HTML.
- **Rethrowing a caught error needs `{ cause }`** or lint fails.
