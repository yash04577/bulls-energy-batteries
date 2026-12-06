# CLAUDE.md — Ecommerce Store (India, Razorpay)

Read this file fully at the start of every session. It is the source of truth for how we build this project.

## 1. What we are building

A full ecommerce app: users browse products, add to cart, pay via Razorpay, see order history. Admins manage products, users and orders. Target: working MVP deployed publicly, built in 5 phases (days).

### User screens
Landing, Browse (search/filter/pagination), Product detail, Cart, Checkout, Order confirmation, Order history, Profile, Login, Signup, Forgot password, Reset password, Support (contact form), Terms, Privacy, Refund Policy, 404.

### Admin screens (under /admin)
Login, Product CRUD (with image upload), User listing, Order listing (with status dropdown). No admin signup: admins are created by a seed script.

## 2. Repo layout (pnpm monorepo)

```
/
├── CLAUDE.md
├── PROMPTS.md
├── package.json            # root, workspaces scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── shared/                 # @store/shared — types + Zod schemas (API contract)
├── api/                    # @store/api — Express + TypeScript + Mongoose
└── web/                    # @store/web — TanStack Start
```

- Use **pnpm workspaces**. Root scripts: `dev` (runs api + web), `build`, `lint`, `typecheck`, `test`.
- `shared` is imported by both `api` and `web` as `@store/shared`.

## 3. Tech stack

- **Frontend:** TanStack Start (React, TypeScript, SSR), TanStack Router, TanStack Query, Tailwind CSS, shadcn/ui (or Radix) components, react-hook-form + Zod.
- **Backend:** Node 22+ (pnpm 11 requires ≥22.13), Express, TypeScript, Mongoose, Zod, bcrypt, jsonwebtoken, helmet, cors, express-rate-limit, pino logger, multer (memory storage) → Cloudinary, Resend (email), Razorpay SDK.
- **DB:** MongoDB Atlas.
- **Tests:** Vitest + supertest + mongodb-memory-server for the API.
- **Deploy:** API on **Render**, web on **Cloudflare Workers**, DB on **MongoDB Atlas**. (Phase 1 chose Cloudflare over the Vercel this originally said; `PROMPTS.md` still assumes Vercel in places. `docs/deploy.md` is the checklist, `docs/DEPLOY-WEB.md` the Cloudflare detail.)
- IMPORTANT: library versions and setup commands change. For TanStack Start, Tailwind, shadcn, etc., **follow the current official docs**, not memory. Check the docs before scaffolding.

## 4. Working rules (how you must behave)

1. **Work in phases.** The current phase is listed in section 12. Do only the task I give you. When done, stop, summarize in under 10 lines, and list anything I must do manually. Never start the next phase on your own.
2. Before big tasks, give a short plan (bullets) and then proceed. Ask me only when blocked by a decision that is truly mine.
3. After each task: run `pnpm typecheck` and `pnpm lint` (and tests if they exist). Fix failures before reporting done.
4. Keep commits small. Suggest a commit message at the end of every task. Do not push.
5. Don't add libraries beyond section 3 without telling me why.
6. No secrets in code. Env vars only. Keep `.env.example` files up to date in `api/` and `web/`.
7. Prefer simple, readable code over clever abstractions. This is an MVP.
8. If something in these rules conflicts with my prompt, tell me and follow my prompt.

## 5. Architecture rules

### API contract
- `shared/` holds all Zod schemas and inferred TS types for: User, Product, CartItem, Address, Order, SupportMessage, and every request/response body.
- `shared/API.md` lists every route: method, path, auth requirement, request body, response shape, error cases. Keep it updated whenever a route changes.
- Success responses: `{ data: ... }`. Errors: `{ error: { code: string, message: string, details?: any } }`. Paginated lists: `{ data: [...], page, pageSize, total }`.

### Frontend data layer
- **Components never call `fetch` directly.** All data access goes through `web/src/services/*` (e.g. `productService`, `authService`, `orderService`, `adminService`, `paymentService`).
- In Phase 1, services return **mock data** (from `web/src/mocks/`) with a small artificial delay (300–600ms), shaped **exactly** like the real API responses (same types from `@store/shared`). In Phase 3 only the bodies of the service files change.
- Use TanStack Query for all server state. Build real loading, empty and error states from day one.
- Services read the API base URL from env: `VITE_API_URL` (browser) and `API_URL_INTERNAL` (server-side, SSR). Create one `apiClient` helper that picks the right one.

### Auth model (MVP)
- Single JWT (e.g. 7 days) sent as `Authorization: Bearer <token>`. Stored in localStorage on the client. No cookies, no refresh tokens in MVP.
- Because of this, **SSR only for public pages** (landing, browse, product detail, static pages). Authenticated pages (cart checkout, profile, orders, admin) fetch on the client.
- Roles: `user` and `admin`. A role guard middleware protects `/admin/*` routes on the API. Route guards on the frontend are only for UX, never for security.
- Passwords hashed with bcrypt (cost 10+). Forgot password uses a random token, stored hashed, expires in 30 minutes, single use.
- **Signup requires an emailed OTP.** `POST /auth/signup` creates nothing — it writes a `PendingSignup` (bcrypt-hashed 6-digit code, bcrypt-hashed password) and emails the code; `POST /auth/verify-email` is the only place a `User` is created. There is deliberately no `emailVerified` flag: an unverified address never becomes an account, so no other route has to check one. Code lives 10 minutes, 5 wrong attempts burn it, resend is capped at 5 with a 60s cooldown.

### Money
- **All prices are whole integer rupees** (₹499 = 499) everywhere: DB, API, frontend state, URLs. Format for display via one helper `formatPrice()`.
- Integer, never a float: money held as a decimal drifts (`0.1 + 0.2 !== 0.3`). The cost is that a price cannot be ₹499.50 — only whole rupees. Forms round what a human types.
- **Razorpay takes amounts in paise.** Multiply by 100 at the two Razorpay boundaries only — `createRazorpayOrder` on the API, and the Checkout modal options in `web/src/lib/razorpay.ts`. Nowhere else.
- Currency is INR only.
- **No shipping charge and no discounts in the MVP.** Delivery is arranged manually outside the app.

### GST
- Product prices are **net — exclusive of GST**. Tax is added on top at checkout, so an order's `amount` is *not* the sum of its lines: it is the net subtotal, plus GST, plus a round-off to a whole rupee. The "Round off" line is conventional on Indian invoices and is recorded, never hidden.
- **Tax is the one thing held in paise**, because 18% of ₹499 is ₹89.82 and no amount of wishing makes that whole. `order.tax.*Paise` and `items[].taxPaise` are integer paise; everything else stays whole rupees. The invariant, asserted in tests: `subtotal × 100 + taxPaise + roundOffPaise === amount × 100`.
- All of it is computed by **one function**, `computeOrderTax` in `shared/src/gst.ts`. The API calls it to charge; the cart and checkout call it to quote. They cannot disagree.
- `hsnCode` and `gstRate` live per product (admin-editable, defaulting to 8507 60 00 at 18%) and are **snapshotted onto order items**, so reclassifying a product cannot restate an issued invoice.
- Place of supply is the delivery address's state: the seller's own state (Uttarakhand, `05`) means CGST+SGST, anything else means IGST. This is why `address.state` is validated against a fixed list, not free text.
- Invoice numbers are `BE/<FY>/<0001>`, sequential within the April–March financial year, allocated by an atomic counter (`Counter` model) the first time an order is marked paid. Allocated once, never reused, never recomputed. A gap is acceptable; a duplicate is not.
- The invoice PDF is rendered **by the API** (`invoice-pdf.ts`, pdfkit) and downloaded from `GET /orders/:id/invoice`. Never by the browser: it is a record of what was charged. It is not emailed — download only.

### Cart
- Cart lives in **localStorage** (items: `{ productId, quantity }`). No server-side cart in MVP.
- At checkout, the frontend sends only `{ productId, quantity }[]` and the address. **The backend looks up prices and computes totals. Never trust a price, total or discount from the client.**

## 6. Payment rules (Razorpay) — critical

Flow:
1. `POST /orders` (auth): validate items, check each product is active and `inStock`, compute total from DB prices, create Order with status `pending`, create Razorpay order (our rupee amount × 100, since Razorpay takes paise; `receipt` = our order id), store `razorpayOrderId` on the Order, return `{ orderId, razorpayOrderId, amount, currency, keyId }`.
2. Frontend opens Razorpay Checkout with that data.
3. On success the frontend calls `POST /payments/verify` with `razorpay_order_id`, `razorpay_payment_id`, `razorpay_signature`. Backend verifies the HMAC-SHA256 signature using the key secret (timing-safe compare), then marks the order `paid`.
4. **Webhook** `POST /webhooks/razorpay` is the source of truth. Verify `X-Razorpay-Signature` against the **raw body** (use `express.raw` on this route only, before the JSON parser). Handle `payment.captured` / `order.paid`. Must be **idempotent**: processing the same event twice must not double-update the order. The webhook must be able to complete an order even if step 3 never happens.
5. **No stock counts.** Availability is the boolean `inStock`, which the admin toggles by hand. It is checked at order creation and nothing is decremented when payment is confirmed, so there is no stock race to guard against.
5a. **The GST tax invoice is issued inside `markOrderPaid`**, hanging off the one atomic transition that can only happen once — so the browser and the webhook cannot both number the same order. Issuing it can never throw: the money has already moved, and a numbering problem must not turn a successful payment into an error.
6. Order items store a **snapshot** (name, price, image, quantity) so later product changes don't alter history.
7. Order statuses: `pending → paid → shipped → delivered`, plus `cancelled`, `failed`, `refunded`. Admin can move paid orders forward; the allowed moves live in `ADMIN_ORDER_STATUS_TRANSITIONS` in `@store/shared`. Delivery is arranged **manually** outside the app, so `shipped`/`delivered` just record what the admin did. Refunds are done from the Razorpay dashboard for MVP.
8. Always keep Razorpay in **test mode** (`rzp_test_` keys) until I explicitly say we go live.

## 7. Security rules

- `helmet`, CORS restricted to the web origin(s) from env, JSON body size limit, rate limiting on `/auth/*` and `/support`.
- Validate every request body/query/params with Zod from `@store/shared`. Return 400 with details on failure.
- Never return password hashes or reset tokens. Never log secrets, tokens or full payment payloads.
- Escape/limit user-provided text. File upload: images only, max 5MB, via Cloudinary.
- Don't reveal whether an email exists on login failure or forgot-password.

## 8. Data models (Mongoose)

- **User:** name, email (unique, lowercase), passwordHash, role, phone?, addresses[], createdAt.
- **Product:** name, slug (unique), description, price (whole rupees, **excl. GST**), compareAtPrice?, hsnCode, gstRate, category (string), images[] (url + publicId), inStock (boolean), isActive, createdAt.
- **Order:** user, items[] (snapshot, incl. hsnCode/gstRate/taxPaise), amount (gross, whole rupees), tax (subtotal, taxKind, placeOfSupply, cgst/sgst/igst/total/roundOff in paise), invoiceNumber?, invoiceDate?, currency, address (snapshot), status, razorpayOrderId, razorpayPaymentId?, paidAt?, webhookEventIds[] (for idempotency), createdAt.
- **Counter:** _id (name, e.g. `invoice:26-27`), seq. Atomic `$inc`, for gapless invoice numbering.
- **SupportMessage:** name, email, subject, message, user?, createdAt.
- **ResetToken:** user, tokenHash, expiresAt, usedAt?.
- **PendingSignup:** email (unique), name, passwordHash, phone?, codeHash, expiresAt, attempts, lastSentAt, resendCount. TTL-swept an hour past expiry.
- Index: Product (slug, category, text index on name/description), Order (user, createdAt), User (email).

## 9. Code conventions

- TypeScript strict. No `any` unless commented why.
- Files: `kebab-case.ts`; React components `PascalCase.tsx`; one component per file.
- API structure: `api/src/{config,models,routes,controllers,middleware,services,utils}`, with `app.ts` (builds the Express app, exported for tests) and `server.ts` (starts it).
- Web structure: `web/src/{routes,components,services,mocks,hooks,lib}`.
- UI: mobile-first, accessible (labels, focus states, alt text), consistent spacing, clean modern design. Currency formatted with `Intl.NumberFormat('en-IN')`.
- SEO: every public page sets title, description, Open Graph tags. Product pages include JSON-LD `Product` structured data.

## 10. Environment variables

**api/.env.example**
```
NODE_ENV=development
PORT=4000
MONGODB_URI=
JWT_SECRET=
JWT_EXPIRES_IN=7d
WEB_ORIGIN=http://localhost:3000
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
RESEND_API_KEY=
EMAIL_FROM=
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
ADMIN_SEED_EMAIL=
ADMIN_SEED_PASSWORD=
```

**web/.env.example**
```
VITE_API_URL=http://localhost:4000
API_URL_INTERNAL=http://localhost:4000
VITE_RAZORPAY_KEY_ID=
VITE_SITE_URL=http://localhost:3000
```
(Validate API env with Zod at startup and fail fast with a clear message.)

## 11. Definition of done (per phase)

- **Phase 1:** every screen exists, works end to end on mock data, looks good on mobile + desktop, has loading/empty/error states, typecheck + lint pass.
- **Phase 2:** every route in `shared/API.md` is implemented and tested; payment flow works in Razorpay test mode via the API; tests pass.
- **Phase 3:** web talks to the real API, full buy flow works locally and on the deployed URLs.
- **Phase 4:** bug list from manual testing is fixed; failure cases are handled.
- **Phase 5:** hardened, SEO done, monitoring and backups set, README complete.

## 12. Current phase

> **Phase 3 complete (dev-only scope).** — update this line manually at the
> start of each day.
>
> Dev is deployed and verified at <https://dev.bullsenergylithium.com>.
> Production deployment is **deliberately deferred**, not treated as
> unfinished Phase 3 work — likely to be folded into Phase 5 go-live instead
> of done as a separate step. `docs/PHASE-3-HANDOFF.md` is the handoff and
> lists what's deferred and open. `docs/deploy.md` is the deployment checklist
> for whenever production happens.
>
> Next up: **Phase 4** (fixes and failure cases, `PROMPTS.md` DAY 4) — not
> started. Testing runs against dev (see `docs/PHASE-3-HANDOFF.md` §5).
>
> Earlier handoffs still describe their own layers: `docs/PROGRESS.md` for the
> web app's structure, `docs/PHASE-2-HANDOFF.md` for the API.
