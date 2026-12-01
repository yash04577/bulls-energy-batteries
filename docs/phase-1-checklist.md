# Phase 1 checklist — every screen and how to reach it

Phase 1 is the complete UI running on **mock data**. No backend is involved:
services in `web/src/services/*` return fixtures from `web/src/mocks/*` after a
300–600ms delay. Phase 3 replaces only those service bodies.

## Running it

```bash
pnpm install
pnpm dev          # web on http://localhost:3000, api on http://localhost:4000
```

The API is only a `/health` skeleton in Phase 1 — the web app never calls it.

## Mock logins

Any password of one character or more is accepted. **Only these two emails
sign in**; everything else is rejected as invalid credentials.

| Email            | Role  | Use it for                      |
| ---------------- | ----- | ------------------------------- |
| `user@test.com`  | user  | cart, checkout, orders, profile |
| `admin@test.com` | admin | everything above, plus `/admin` |

Signing up with a new email also works and creates a session, but that account
disappears on reload (the mock database is in memory).

### Other mock triggers

| Where                     | Input                      | Result                        |
| ------------------------- | -------------------------- | ----------------------------- |
| `/reset-password?token=…` | `token=expired`            | "link has expired" error      |
| `/reset-password?token=…` | token shorter than 8 chars | "link is not valid" error     |
| Profile → Change password | current = `wrongpassword`  | wrong-password error          |
| Checkout → Simulate       | failure / cancel           | the two unhappy payment paths |

The **Simulate payment** control on checkout only renders in `pnpm dev`; it is
compiled out of production builds.

---

## Public screens

No sign-in needed. These are server-rendered, with title, description, Open
Graph tags and a canonical URL in the initial HTML.

| Screen          | URL                                                | What to check                                                   |
| --------------- | -------------------------------------------------- | --------------------------------------------------------------- |
| Landing         | `/`                                                | Hero, category rail, new arrivals, trust badges, newsletter CTA |
| Browse          | `/products`                                        | Grid, filters sidebar, sort, pagination                         |
| Browse filtered | `/products?category=Chargers&sort=price_asc`       | Filters restored from the URL; shareable                        |
| Search          | `/products?q=21700`                                | Part-number search works (4 hits)                               |
| No results      | `/products?minPrice=99999999`                      | Empty state with "Clear all filters"                            |
| Product detail  | `/products/molicel-p42a-21700-4200mah-45a-cell`    | Gallery, price, stock, quantity, add to cart, related, JSON-LD  |
| Out of stock    | `/products/eve-lf105-105ah-lifepo4-prismatic-cell` | Add to cart disabled; JSON-LD says `OutOfStock`                 |
| Product 404     | `/products/does-not-exist`                         | HTTP 404 with a friendly message                                |
| Support         | `/support`                                         | Contact form + FAQ accordion                                    |
| Contact         | `/contact`                                         | Email, phone, address, hours                                    |
| Terms           | `/terms`                                           | **TODO banner** — placeholder policy                            |
| Privacy         | `/privacy`                                         | **TODO banner**                                                 |
| Refund policy   | `/refund-policy`                                   | **TODO banner**                                                 |
| Shipping policy | `/shipping-policy`                                 | **TODO banner**                                                 |
| 404             | any unknown URL, e.g. `/nope`                      | HTTP 404, full header and footer                                |

## Auth screens

Rendered without the storefront header and footer, and all are `noindex`.

| Screen          | URL                              | Notes                                        |
| --------------- | -------------------------------- | -------------------------------------------- |
| Sign in         | `/login`                         | `?redirect=/profile` returns you there after |
| Sign up         | `/signup`                        | Creates a session; lost on reload            |
| Forgot password | `/forgot-password`               | Same reply whether or not the email exists   |
| Reset password  | `/reset-password?token=abc12345` | Without a token, prompts for a new link      |

## Signed-in screens — `user@test.com`

Guarded in the browser only (the API is the real boundary in Phase 2). Visiting
one while signed out bounces to `/login?redirect=…`.

| Screen             | URL                        | What to check                                      |
| ------------------ | -------------------------- | -------------------------------------------------- |
| Cart               | `/cart`                    | Quantity, remove, totals; empty state when cleared |
| Checkout           | `/checkout`                | Saved-address picker, new-address form, Pay        |
| Order confirmation | `/orders/:id/confirmation` | Reached after paying                               |
| Order history      | `/orders`                  | Status badges, status filter, pagination           |
| Order detail       | `/orders/:id`              | Items, address, payment reference                  |
| Profile            | `/profile`                 | Name/phone, addresses, change password, sign out   |

### The buy flow, end to end

1. `/products` → open any in-stock product → **Add to cart**
2. Header cart badge increments → **/cart** → adjust quantity → **Checkout**
3. Not signed in? You land on `/login?redirect=/checkout`; sign in and you are
   returned to checkout.
4. Pick a saved address or fill a new one → **Pay ₹…**
5. Redirects to the confirmation page; the cart is now empty.
6. The order appears in `/orders` and in `/admin/orders`.

Use the dev-only **Simulate payment** control to walk the _failure_ and
_cancel_ paths: both leave the order `pending`, leave the cart untouched, and
can be retried.

## Admin screens — `admin@test.com`

Everything under `/admin` is `noindex, nofollow`.

| Screen        | URL                   | What to check                                          |
| ------------- | --------------------- | ------------------------------------------------------ |
| Admin sign in | `/admin/login`        | The only `/admin/*` page with no guard and no sidebar  |
| Dashboard     | `/admin`              | Revenue, orders to ship, stock, admin count            |
| Products      | `/admin/products`     | Search, pagination, status badges, delete confirmation |
| New product   | `/admin/products/new` | Slug auto-fills, price in ₹, image upload              |
| Edit product  | `/admin/products/:id` | Slug does **not** auto-change on rename                |
| Users         | `/admin/users`        | Search, role badge, order count (read-only)            |
| Orders        | `/admin/orders`       | Status filter, search by id/email, status dropdown     |
| Order detail  | `/admin/orders/:id`   | Items, address, payment; status dropdown               |

Signing in as `user@test.com` and visiting `/admin` redirects to
`/admin/login` — the account is rejected with "does not have admin access".

### Status transitions worth trying

The dropdown is built from `ADMIN_ORDER_STATUS_TRANSITIONS` in
`@store/shared`, the same map the API will validate against, so it can only
offer legal moves:

| From                              | Admin may move to                  |
| --------------------------------- | ---------------------------------- |
| `pending`                         | `cancelled`                        |
| `paid`                            | `shipped`, `cancelled`, `refunded` |
| `shipped`                         | `delivered`, `cancelled`           |
| `delivered`                       | `refunded`                         |
| `cancelled`, `failed`, `refunded` | terminal                           |

An admin can never mark an order **paid** — only the payment flow does that.

---

## Deliberate edge cases in the mock data

The fixtures are shaped so every UI state is reachable without editing code:

- **2 out-of-stock** products — add-to-cart disabled, `OutOfStock` in JSON-LD
- **1 inactive** product — hidden from the storefront, visible in admin
- **4 discounted** products — compare-at price and "% off" badge
- **16 multi-image** products — gallery thumbnails
- **All 7 order statuses** appear in `/orders` and `/admin/orders`
- **4 users with no saved address** — checkout's new-address path
- **1 pending order containing a since-delisted product** — order history still
  renders it from the snapshot

## Known Phase 1 limitations

- The mock database lives in memory: new products, orders, addresses and signups
  reset on reload. The cart is the exception — it is in `localStorage`.
- The newsletter form on the landing page has no backend and only acknowledges.
- Policy pages carry placeholder text behind a TODO banner and must be replaced
  before Razorpay live activation.
- Razorpay Checkout is simulated. The real popup arrives in Phase 3 (task 3.2).
- Route guards are UX only; the API's auth middleware is the real boundary and
  is built in Phase 2.
