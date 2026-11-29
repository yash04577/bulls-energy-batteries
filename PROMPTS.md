# PROMPTS.md — Step-by-step build guide

Paste each prompt into Claude Code one at a time. After each task: check the result, run the app, commit, then move on. Don't batch tasks.

---

## STEP 0 — Do this yourself (30–45 min, before any prompts)

### 0.1 Create the project folder and put the files in
```bash
mkdir ecommerce-store && cd ecommerce-store
git init
# copy CLAUDE.md and PROMPTS.md into this folder (the ROOT of the project)
```
`CLAUDE.md` must be in the **root** of the repo. Claude Code reads it automatically when you run `claude` from this folder. Always start Claude Code from the root.

### 0.2 Create accounts and keys (save them in a password manager)
| Service | What you need |
|---|---|
| MongoDB Atlas | free cluster, DB user, connection string, allow access from anywhere (0.0.0.0/0) for now |
| Cloudinary | cloud name, API key, API secret |
| Resend | API key (use `onboarding@resend.dev` as sender until you verify a domain) |
| Razorpay | sign up, get **test** key id + secret. **Start KYC for live mode today.** |
| GitHub | create an empty private repo `ecommerce-store` |
| Render | account (connect GitHub) |
| Vercel | account (connect GitHub) |
| ngrok (or Cloudflare Tunnel) | for testing webhooks locally |

### 0.3 Check tools
Node 20+, pnpm (`npm i -g pnpm`), git, Claude Code.

### 0.4 Start Claude Code
```bash
claude
```

---

## PROMPT 0 — Scaffold the monorepo

```
Read CLAUDE.md fully. Then scaffold the monorepo exactly as described in section 2.

1. Root: package.json with pnpm workspaces, pnpm-workspace.yaml, tsconfig.base.json, .gitignore, .editorconfig, prettier + eslint config, root scripts (dev, build, lint, typecheck, test).
2. shared/: TypeScript package named @store/shared, built so both api and web can import it (keep it simple: export TS source directly via workspace, or use tsup — choose the simplest approach that works with both and tell me which).
3. api/: Express + TypeScript skeleton with app.ts / server.ts split, a /health route, Zod-validated env loading, pino logger. Use tsx for dev. Add .env.example from CLAUDE.md.
4. web/: TanStack Start app. Check the CURRENT official TanStack Start docs for the setup commands, do not rely on memory. Add Tailwind CSS and shadcn/ui, TanStack Query. Add .env.example from CLAUDE.md.
5. `pnpm dev` should run api and web together.

Verify: pnpm install, pnpm typecheck, pnpm lint pass, api /health returns 200, web home page loads, and web can import a type from @store/shared. Update CLAUDE.md section 12 to "Phase 1". Do not build any features. Give me a commit message.
```

After it finishes: run `pnpm dev`, open the web app and `localhost:4000/health`, then commit and push to GitHub.

---

# DAY 1 — Full UI with mock data

> Set CLAUDE.md section 12 to "Phase 1 (UI + mock data)".
> Your side tasks today: Razorpay KYC, write real copy for policy pages if you have it.

### Task 1.1 — The contract (shared types, routes, mocks)
```
Phase 1, task 1.1. Build the API contract and mock data.

1. In shared/, create Zod schemas + inferred types for: User, Address, Product, CartItem, Order (with item snapshot), SupportMessage, and all request/response bodies (signup, login, forgot/reset password, product list query with search/category/sort/page, create/update product, create order, verify payment, update order status, support message, profile update).
2. Write shared/API.md listing EVERY route we will need (auth, products, orders, payments, webhook, admin products/users/orders, support, profile) with method, path, auth, request, response, errors. Follow the response envelope in CLAUDE.md.
3. In web/src/mocks/, create realistic mock data: 24 products across 4 categories (use placeholder images from a free source such as picsum or unsplash URLs), 15 users, 20 orders in varied statuses.
4. Do not build UI yet.

Show me the route list when done so I can review it. Run typecheck and lint.
```
**Review the route list yourself before moving on.** This is the contract for the whole project.

### Task 1.2 — App shell, design system, services layer
```
Phase 1, task 1.2.

1. Create web/src/services/* (authService, productService, orderService, paymentService, adminService, supportService) with the final function signatures using types from @store/shared. Bodies return mock data from web/src/mocks with a 300-600ms delay. Include mock behaviors: login succeeds for user@test.com / admin@test.com with any password, filtering/search/pagination work against the mock list, creating an order returns a fake pending order.
2. Create the apiClient helper (reads VITE_API_URL in browser, API_URL_INTERNAL on the server) even though unused for now.
3. Create an auth context + hook (mock for now; token in localStorage) and a cart store (localStorage, with add/remove/update/clear and derived totals).
4. Build the layout: responsive header (logo, search, cart icon with count, user menu), footer (links to Terms/Privacy/Refund/Support), admin layout with sidebar.
5. Route guards: user-only routes redirect to /login; admin routes redirect to /admin/login.
6. A formatPrice() helper (paise → ₹, en-IN) and shared UI pieces: ProductCard, Skeletons, EmptyState, ErrorState, Pagination, Toasts.

Pick a clean, modern visual style (neutral palette, one accent colour) and apply it consistently. Run typecheck and lint, and open the app to verify the shell renders.
```

### Task 1.3 — Public storefront pages
```
Phase 1, task 1.3. Build the public pages using services + TanStack Query. These must be SSR-friendly (load data in route loaders where it makes sense) and set SEO meta (title, description, Open Graph).

1. Landing page: hero, featured categories, featured products, trust badges, newsletter-style CTA (no backend needed).
2. Browse products (/products): search, category filter, sort, price range, pagination, URL-synced filters (use router search params), loading skeletons, empty state.
3. Product detail (/products/$slug): image gallery, price, stock status, quantity selector, add to cart, description, related products, JSON-LD Product structured data, 404 for unknown slug.

Make everything responsive. Run typecheck and lint.
```

### Task 1.4 — Cart, checkout, confirmation
```
Phase 1, task 1.4.

1. Cart page: items with quantity controls, remove, order summary (subtotal, shipping rule: free above ₹999 else ₹49, total), empty state, checkout button.
2. Checkout (/checkout, auth required): address form with react-hook-form + Zod (use the Address schema), saved address picker from the user's profile, order summary, "Pay now" button. For now, Pay now calls paymentService mock which simulates a Razorpay success after 1.5s (we integrate the real Razorpay Checkout in Phase 3), then redirects to the confirmation page. Handle the failure/cancel path too.
3. Order confirmation (/orders/$id/confirmation).
4. Make sure the cart persists across refresh and clears after a successful order.

Note: totals shown in UI are for display only. The backend will recompute them later. Run typecheck and lint.
```

### Task 1.5 — Auth, account, support, static pages
```
Phase 1, task 1.5.

1. Login, Signup, Forgot password, Reset password (/reset-password?token=...) pages with validation, error messages, loading states, and redirect-back-after-login.
2. Profile page: edit name/phone, manage saved addresses (add/edit/delete), change password form, logout.
3. Order history page (list with status badges, pagination) and order detail page.
4. Support page: contact form (name, email, subject, message) + FAQ accordion.
5. Static pages: Terms & Conditions, Privacy Policy, Refund & Cancellation Policy, Shipping Policy, Contact info. Use clear placeholder text with a `TODO: replace with real policy` note at the top of each. (Razorpay reviews these pages for live activation.)
6. A friendly 404 page and a generic error boundary page.

Run typecheck and lint.
```

### Task 1.6 — Admin panel
```
Phase 1, task 1.6. Build the admin panel under /admin using the admin layout.

1. Admin login page (/admin/login). No signup page.
2. Product management: table with search + pagination, create/edit form (name, slug auto-generated, description, price in ₹ converted to paise, category, stock, active toggle, multi-image upload UI with preview — mock upload for now), delete with confirm dialog.
3. User listing: table with search, role badge, joined date, order count (read-only).
4. Order listing: table with filters by status, search by order id/email, a status dropdown to move an order forward (paid → shipped → delivered, or cancelled), and an order detail drawer/page showing items, address, payment info.
5. Make all tables usable on tablet width.

Run typecheck and lint.
```

### Task 1.7 — Polish and review pass
```
Phase 1, task 1.7. Review pass over everything built in Phase 1.

1. Walk through every route and check: loading, empty and error states, mobile layout (360px), keyboard focus, form validation messages, SEO meta on public pages.
2. Check that NO component calls fetch directly and that all prices are handled in paise via formatPrice.
3. Write a short list of anything incomplete or inconsistent, then fix it.
4. Create a docs/phase-1-checklist.md that lists each screen and how to reach it (URL, and which mock login to use).

Run typecheck, lint, and a production build of web. Give me a final summary.
```
**Your check:** click through the entire buy flow and every admin screen on desktop and phone width. Commit + push. Day 1 done.

---

# DAY 2 — Backend, tested on its own

> Set CLAUDE.md section 12 to "Phase 2 (backend)".
> Put real values in `api/.env` (Atlas, Cloudinary, Resend, Razorpay test keys, a long random JWT_SECRET, webhook secret, admin seed credentials).

### Task 2.1 — API foundation, models, seed
```
Phase 2, task 2.1. Read shared/API.md and CLAUDE.md.

1. Set up in api/: Mongo connection (Mongoose), central error handler producing the error envelope, async handler wrapper, a validate(schema) middleware using Zod schemas from @store/shared, helmet, CORS from WEB_ORIGIN, JSON body limit, request logging with pino, rate limiter helpers.
2. Create all Mongoose models from CLAUDE.md section 8 with indexes.
3. Create `pnpm --filter @store/api seed:admin` which creates (or updates) the admin user from ADMIN_SEED_EMAIL / ADMIN_SEED_PASSWORD, and `seed:products` which loads ~24 sample products into the DB (reuse the same data as the web mocks, converted to the Product schema).
4. Test setup: Vitest + supertest + mongodb-memory-server with helpers to create users/products and get tokens.

Run typecheck, lint, and a trivial test that boots the app. Don't build routes yet.
```

### Task 2.2 — Auth
```
Phase 2, task 2.2. Implement auth routes per shared/API.md:
signup, login, GET /auth/me, forgot-password, reset-password, change-password, and profile update + address CRUD.

Requirements:
- bcrypt hashing, JWT per CLAUDE.md, auth middleware (requireAuth) and requireAdmin middleware.
- Forgot password: generate random token, store its hash with a 30 minute expiry, send an email via Resend with a link to `${WEB_ORIGIN}/reset-password?token=...`. Always return the same response whether or not the email exists. Single-use tokens.
- Rate limit /auth/* (stricter on login and forgot-password).
- Admin login uses the same login endpoint but the response includes role; the frontend decides where to go.

Write integration tests: signup/login happy path, duplicate email, wrong password, protected route without token, non-admin hitting an admin route (403), forgot/reset flow with token reuse failing, expired token failing. Run typecheck, lint, tests.
```

### Task 2.3 — Products, uploads, admin endpoints, support
```
Phase 2, task 2.3. Implement per shared/API.md:

1. Public: GET /products (search via text index, category filter, price range, sort, pagination), GET /products/:slug, GET /categories (distinct categories).
2. Admin: POST/PUT/DELETE /admin/products (slug uniqueness, validation), POST /admin/uploads (image upload via multer memory storage → Cloudinary, images only, max 5MB, returns url + publicId), delete image on product image removal.
3. Admin: GET /admin/users (search, pagination, order count), GET /admin/orders (filter by status, search, pagination), GET /admin/orders/:id, PATCH /admin/orders/:id/status (only valid transitions).
4. POST /support (rate limited): save SupportMessage and email it to EMAIL_FROM via Resend.
5. User: GET /orders (own orders), GET /orders/:id (own only, 404 for others).

Write tests for product filtering/pagination, admin-only protection, invalid status transitions, and "user cannot read another user's order". Run typecheck, lint, tests.
```

### Task 2.4 — Payments (take your time here)
```
Phase 2, task 2.4. Implement the Razorpay payment flow EXACTLY as described in CLAUDE.md section 6.

1. POST /orders: validate items, check products are active and in stock, compute amounts from DB prices (shipping rule: free above ₹999 else ₹49, in paise), create Order (pending) with item + address snapshots, create the Razorpay order, store razorpayOrderId, return the data the frontend needs for Checkout.
2. POST /payments/verify: verify HMAC signature with timing-safe compare, only for the logged-in user's own order; mark paid (idempotently); decrement stock atomically.
3. POST /webhooks/razorpay: raw body, verify X-Razorpay-Signature using RAZORPAY_WEBHOOK_SECRET, handle payment.captured / order.paid / payment.failed, idempotent (use event id stored on the order), can complete an order that /verify never completed.
4. Put the "mark order paid + decrement stock" logic in ONE service function used by both /verify and the webhook, so the logic can't diverge. It must be safe to call twice.
5. Mock the Razorpay SDK in tests.

Tests (required): price tampering (client sends a fake price → ignored), out-of-stock at order creation, invalid signature rejected, valid signature marks paid, verify called twice doesn't double-decrement stock, webhook called twice doesn't double-decrement, webhook completes an order without /verify, concurrent orders for the last unit never make stock negative.

Run typecheck, lint, tests. Then write docs/payments.md describing the flow and how to test it with ngrok and Razorpay test cards.
```
**Review this code yourself line by line** (signature verification, amount calculation, stock logic). Then test once manually with ngrok + the webhook registered in the Razorpay dashboard (test mode).

### Task 2.5 — API verification
```
Phase 2, task 2.5. Final backend pass.

1. Compare every route in shared/API.md with the implementation. List any mismatch (route missing, shape different) and fix it, or update API.md if the implementation is the better choice (tell me which).
2. Check every route has Zod validation, correct auth, and consistent error envelopes.
3. Add a Postman/Bruno/.http collection file under api/requests/ covering every route.
4. Run the full test suite and report coverage of the payments and auth modules.
```
**Your check:** hit the API with the `.http` file, do a test payment through the API with ngrok, check the data in Atlas. Commit + push. Day 2 done.

---

# DAY 3 — Connect and deploy

> Set CLAUDE.md section 12 to "Phase 3 (connect + deploy)".

### Task 3.1 — Replace mocks with real calls
```
Phase 3, task 3.1. Connect the web app to the real API.

1. Implement apiClient: base URL (VITE_API_URL in browser, API_URL_INTERNAL on server), attaches the Bearer token from the auth store, parses the { data } / { error } envelope into typed results and typed errors, and on a 401 clears auth and redirects to /login (not for the login endpoint itself).
2. Replace the bodies of ALL service files with real API calls. Keep function signatures identical. Keep the mock files in web/src/mocks but unused (we may need them for tests).
3. Real auth flow: signup, login, me, logout, forgot/reset, profile, addresses.
4. Admin: real product CRUD with real image upload (POST /admin/uploads), users, orders.
5. Public pages with SSR: make sure server-side loaders call API_URL_INTERNAL and that public pages render real data in the initial HTML (verify with view-source).
6. Fix any shape mismatches between the mock and the real API. If shared types need changing, change them in @store/shared and update both sides.

Run both apps locally against a real Atlas DB and click through everything except payment. Typecheck, lint.
```

### Task 3.2 — Razorpay Checkout on the frontend
```
Phase 3, task 3.2. Integrate real Razorpay Checkout.

1. Load the Razorpay checkout.js script lazily on the checkout page only.
2. Flow: call POST /orders → open Razorpay Checkout with returned razorpayOrderId, amount, key, prefilled name/email/phone → on success call POST /payments/verify → redirect to the confirmation page. On dismiss/failure show a clear message and let the user retry payment for the same pending order (add an endpoint or reuse the order if needed — tell me what you chose).
3. The confirmation page should poll the order status for up to ~15 seconds if it is still `pending` (the webhook may be completing it), then show the final state.
4. Clear the cart only after the order is confirmed paid.
5. Prevent double-clicks on Pay (disable button, guard against duplicate order creation).

Then walk me through testing with Razorpay test cards/UPI, including: success, failure, and closing the popup. Typecheck, lint.
```

### Task 3.3 — Deployment preparation
```
Phase 3, task 3.3. Prepare for deployment. Do not deploy yet.

1. API on Render: ensure `pnpm build` + `node dist/server.js` works from the monorepo (including building @store/shared). Add a render.yaml (or document exact settings: root dir, build command, start command, health check path /health, Node version). Make sure the server listens on process.env.PORT and trusts the proxy (app.set('trust proxy', 1)) for rate limiting.
2. Web on Vercel: configure TanStack Start for a Vercel deployment using the CURRENT official docs/preset for TanStack Start hosting. Document root directory, build command, and env vars. Note anything specific to pnpm monorepos.
3. Write docs/deploy.md: a numbered checklist with every env var for api and web (production values described, not real secrets), the order to do things in, how to set the Razorpay webhook URL and events (payment.captured, order.paid, payment.failed), how to run the admin seed against production, and how to roll back.
4. Make sure CORS WEB_ORIGIN supports the production domain and (optionally) preview domains safely.

Run a production build locally for both api and web and confirm they start.
```

### Task 3.4 — Deploy (you do the clicking, Claude guides)
Steps for you:
1. Push the repo to GitHub.
2. **Render:** new Web Service from the repo → follow `docs/deploy.md` → add all API env vars (use test Razorpay keys) → deploy → check `https://<api>.onrender.com/health`.
3. In Atlas Network Access, make sure Render can connect (0.0.0.0/0 for MVP).
4. **Vercel:** import repo → set root directory and env vars (`VITE_API_URL` = Render URL, `API_URL_INTERNAL` = same Render URL, `VITE_RAZORPAY_KEY_ID`, `VITE_SITE_URL`) → deploy.
5. Update `WEB_ORIGIN` on Render to the Vercel URL and redeploy the API.
6. Razorpay dashboard (test mode) → Webhooks → add `https://<api>.onrender.com/webhooks/razorpay`, set the secret = `RAZORPAY_WEBHOOK_SECRET`, select events.
7. Run seed scripts against the production DB (temporarily point `MONGODB_URI` locally to prod Atlas, run `seed:admin` and `seed:products`, then switch it back).

If anything fails, paste the exact error into Claude Code with:
```
Phase 3, task 3.4. The deployment failed. Here is the exact error / log output: <paste>. This is the service: <Render or Vercel>. Diagnose the cause, tell me the fix, and apply any code/config changes needed. Don't change unrelated things.
```

**Done when:** a stranger can open the Vercel URL, sign up, buy in test mode, and you see the paid order in the admin panel.

---

# DAY 4 — Fixes and failure cases

> Set CLAUDE.md section 12 to "Phase 4 (fixes)".

### Task 4.1 — Your manual testing pass (no prompt)
Test on the **deployed** site, desktop and phone. Keep a `BUGS.md` with: what you did, what you expected, what happened, screenshot/error.

Checklist: every user screen, every admin screen, signup → login → logout, forgot password email arrives and the link works, image upload, search/filters, cart persistence, checkout with a new address, successful payment, failed payment, closing the Razorpay popup, paying then closing the tab immediately (webhook should still mark it paid), wrong password, expired session (delete token in localStorage and refresh), admin URL as a normal user (must be blocked), Render cold start behaviour.

### Task 4.2 — Failure-case tests
```
Phase 4, task 4.2. Review the payment and order flow for failure handling and write tests/fixes where missing:

1. Pending orders that never get paid: add a cleanup/expiry approach (e.g. mark pending orders older than 1 hour as `failed` via a script or a lightweight scheduled check; tell me the simplest option for Render).
2. A user retrying payment for the same pending order.
3. Webhook arriving BEFORE the /verify call, and after.
4. Webhook with a bad signature, replayed webhook, unknown order id.
5. Product deleted/deactivated while in a user's cart or between order creation and payment.
6. Razorpay API down during order creation → clear error to the user, no orphan pending order left behind (or clean it up).

For each: say whether it was already handled, add a test, and fix if it fails. Run all tests.
```

### Task 4.3 — Fix bugs from BUGS.md (repeat per bug or small group)
```
Phase 4, task 4.3. Here is a bug from my testing on the deployed site:

What I did: <steps>
Expected: <expected>
Actual: <actual>
Error/log/screenshot description: <paste>

Find the root cause (don't just patch the symptom), fix it, add a test if it's in the API, and tell me how to verify the fix.
```
Commit after each fix. Redeploy and re-test after each group of fixes.

### Task 4.4 — UX pass with real data
```
Phase 4, task 4.4. Now that real data flows, do a UX pass on the web app:

1. Image handling: Cloudinary transformations for sized/optimised images (f_auto, q_auto, width), lazy loading, fixed aspect ratios to avoid layout shift.
2. Perceived performance: prefetch on link hover for product links, skeletons that match final layout, no flash of empty content.
3. Error messages: make sure every API error code shows a human-friendly message.
4. Cold-start friendliness: if the API takes >3s on first request, show a subtle "waking up the server" message instead of a blank screen.
5. Accessibility basics: focus states, labels, alt text, contrast.

Typecheck, lint, build.
```

---

# DAY 5 — Production readiness

> Set CLAUDE.md section 12 to "Phase 5 (production)".

### Task 5.1 — Security and hardening review
```
Phase 5, task 5.1. Do a security review of the whole codebase as if you were an attacker, then fix what you find. Check:

1. Every API route: authentication, authorization (users only access their own data; admin routes protected), Zod validation, mass-assignment (users can't set role/price/status via request body).
2. Auth: bcrypt cost, JWT secret strength requirement at startup, token expiry, timing-safe comparisons, reset token handling, rate limits on login/signup/forgot-password/support.
3. Payments: re-verify signature logic, amount computed server-side only, idempotency, raw body handling on the webhook, no secrets in logs.
4. Injection: NoSQL injection (operators in query/body like $gt), regex DoS in search, XSS (any dangerouslySetInnerHTML), open redirects after login.
5. Headers/CORS/body limits, file upload restrictions, dependency audit (`pnpm audit`).
6. Secrets: nothing committed, .env files gitignored, .env.example complete.

Give me a prioritized findings list (critical / high / medium / low), fix critical and high, and tell me what you left for later and why.
```
**Then you personally re-read:** the payments service, signature verification, and auth middleware.

### Task 5.2 — SEO
```
Phase 5, task 5.2. SEO and sharing.

1. Dynamic sitemap.xml (static pages + all active products) and robots.txt (disallow /admin, /checkout, /profile, /orders, /cart).
2. Canonical URLs, Open Graph + Twitter card tags on all public pages, product pages with OG image from the product's first image.
3. JSON-LD: Product (with offers, availability), BreadcrumbList, Organization on landing.
4. Check that public pages render full content in the server HTML (no client-only rendering of main content).
5. A meaningful <title> and meta description per page; noindex on admin/auth pages.
```

### Task 5.3 — Observability, backups, domain (mostly your tasks)
Ask Claude Code for the code parts:
```
Phase 5, task 5.3. Add production observability:
1. Sentry for the API and the web app (using env DSNs, disabled when DSN is empty).
2. Structured request logging in the API with request ids, without logging secrets or full bodies.
3. A /health endpoint that also checks DB connectivity (separate /health/live for the load balancer if useful).
Document the env vars to add.
```
Your side:
- **Atlas:** enable backups (or at minimum take a manual snapshot), tighten network access if you can.
- **Domain:** buy a domain, point `yourdomain.com` → Vercel and `api.yourdomain.com` → Render, enable HTTPS (automatic on both), then update `WEB_ORIGIN`, `VITE_API_URL`, `API_URL_INTERNAL`, `VITE_SITE_URL` and the Razorpay webhook URL.
- **UptimeRobot:** monitor `/health` every 5 minutes (also keeps the free Render tier awake; a paid tier is better for a real launch).
- **Sentry:** create two projects, add the DSNs.
- **Email:** verify your domain in Resend and switch `EMAIL_FROM` to your own address (otherwise emails may land in spam or only deliver to your own inbox).

### Task 5.4 — Go live with Razorpay (only once KYC is approved)
Your side:
1. Razorpay dashboard → switch to live mode → generate **live** key id + secret → create a **new** webhook for the live URL with a **new** secret.
2. Update the production env vars on Render and Vercel (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `VITE_RAZORPAY_KEY_ID`) and redeploy.
3. Make a real payment with a ₹1 test product, confirm the order is marked paid, check the webhook delivery in the dashboard, then refund it from the dashboard.
4. Deactivate the test product.

If KYC isn't ready: stay in test mode and show a clear "test mode" banner (ask Claude Code to add one controlled by an env var).

### Task 5.5 — README and wrap-up
```
Phase 5, task 5.5. Final documentation and cleanup.

1. Write README.md: what the project is, tech stack, repo layout, prerequisites, local setup (step by step), env vars table for api and web, scripts, how to run tests, how to seed data, how to test payments locally (ngrok + test cards), deployment summary linking to docs/deploy.md, and a "known limitations / next steps" section (refresh tokens + httpOnly cookies, server-side cart, admin refunds, order emails, VPS/Docker option, CI/CD).
2. Remove dead code and unused mock imports from production bundles (keep mocks only for tests/dev).
3. Add a basic GitHub Actions workflow: install, typecheck, lint, test on every PR.
4. Run the complete check: pnpm typecheck && pnpm lint && pnpm test && pnpm build. Report results.
```
Tag the release: `git tag v1.0.0 && git push --tags`.

---

## Appendix — Useful prompts for any time

**Start of every new session (Claude Code forgets between sessions):**
```
Read CLAUDE.md. We are in Phase <N>. Check git log and git status to see what's done so far, summarize the current state in 5 lines, then wait for my next task.
```

**When the output looks wrong or drifted from the rules:**
```
Re-read CLAUDE.md sections 4, 5 and 6. Check your last changes against those rules, list any violations, and fix them.
```

**Before committing a phase:**
```
Run typecheck, lint, tests and build. Show me a summary of what changed in this phase (files and purpose), list anything left half-done, and suggest a commit message.
```

**If you're running out of time (what to cut, in order):**
1. Support page FAQ and admin user listing polish
2. Image gallery extras, related products
3. Change password, address book
4. Sentry and extra observability
5. SEO structured data beyond Product
**Never cut:** payment verification, webhook handling, server-side price calculation, auth checks, Day 4 failure-case testing.
