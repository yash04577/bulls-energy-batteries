# API.md — route contract

Every route the app needs. The API implements exactly this; the web services
are typed against it. Schemas live in `shared/src/*` and are re-exported from
`@store/shared`.

Keep this file updated whenever a route changes (CLAUDE.md section 5).

## Conventions

**Base URL** — `VITE_API_URL` in the browser, `API_URL_INTERNAL` during SSR.

**Envelopes**

| Kind      | Shape                                                               |
| --------- | ------------------------------------------------------------------- |
| Success   | `{ "data": ... }`                                                   |
| Paginated | `{ "data": [...], "page": 1, "pageSize": 12, "total": 240 }`        |
| Error     | `{ "error": { "code": "...", "message": "...", "details"?: ... } }` |

**Auth column**

| Value   | Meaning                                                         |
| ------- | --------------------------------------------------------------- |
| –       | public                                                          |
| user    | valid JWT required (`Authorization: Bearer <token>`)            |
| admin   | valid JWT **and** `role === "admin"`                            |
| webhook | no JWT; authenticated by `X-Razorpay-Signature` on the raw body |

**Money** — every amount is a whole number of **rupees**. `₹499` is `499`.
Integer, never decimal, so totals are exact; the store cannot price anything
at ₹499.50. Razorpay's own API takes paise, so the API multiplies by 100 when
it creates a Razorpay order — that conversion never appears in a request or
response below.
Currency is always `INR`. There is **no shipping charge and no discount** in the
MVP: an order's `amount` is exactly the sum of item price × quantity. Delivery
is arranged manually outside the app.

**Validation** — every body, query and param is parsed with the listed Zod
schema. A failure is always `400 VALIDATION_ERROR` with `details` carrying the
field issues. This is omitted from each route's error list below to avoid
repeating it 30 times.

**Common errors** — `401 UNAUTHORIZED` (missing/invalid/expired token) applies
to every `user` and `admin` route; `403 FORBIDDEN` applies to every `admin`
route reached by a non-admin. Also omitted per-route.

**Error codes** — the full list is `API_ERROR_CODES` in
`shared/src/envelope.ts`.

---

## 1. Auth

| #   | Method | Path                    | Auth | Request                 | Response `data`   | Errors                                   |
| --- | ------ | ----------------------- | ---- | ----------------------- | ----------------- | ---------------------------------------- |
| 1   | POST   | `/auth/signup`          | –    | `SignupRequest`         | `SignupChallenge` | `409 EMAIL_TAKEN`, `502 EMAIL_SEND_FAILED` |
| 1a  | POST   | `/auth/verify-email`    | –    | `VerifyEmailRequest`    | `AuthResponse`    | `400 OTP_INVALID`, `400 OTP_EXPIRED`, `400 OTP_ATTEMPTS_EXCEEDED`, `400 NO_PENDING_SIGNUP`, `409 EMAIL_TAKEN` |
| 1b  | POST   | `/auth/resend-otp`      | –    | `ResendOtpRequest`      | `SignupChallenge` | `400 NO_PENDING_SIGNUP`, `429 OTP_RESEND_TOO_SOON`, `429 RATE_LIMITED`, `502 EMAIL_SEND_FAILED` |
| 2   | POST   | `/auth/login`           | –    | `LoginRequest`          | `AuthResponse`    | `401 INVALID_CREDENTIALS`                |
| 3   | GET    | `/auth/me`              | user | –                       | `User`            | –                                        |
| 4   | POST   | `/auth/forgot-password` | –    | `ForgotPasswordRequest` | `MessageResponse` | `429 RATE_LIMITED`                       |
| 5   | POST   | `/auth/reset-password`  | –    | `ResetPasswordRequest`  | `MessageResponse` | `400 INVALID_TOKEN`, `400 TOKEN_EXPIRED` |
| 6   | POST   | `/auth/change-password` | user | `ChangePasswordRequest` | `MessageResponse` | `401 INVALID_CREDENTIALS`                |

Notes:

- **Signup is two steps, and 1 creates nothing.** It parks the details in a
  short-lived `PendingSignup`, emails a 6-digit code and returns `202` with
  `{ email, expiresAt, resendAvailableAt }` — no token. **1a** is what creates
  the `User`, and returns `201` with the usual `AuthResponse`. So an address
  that was never confirmed can never become an account, and no other route has
  to check a verification flag.
- The code expires in **10 minutes**. Five wrong codes destroy the pending
  signup (`OTP_ATTEMPTS_EXCEEDED`) and the whole thing must be restarted; a
  wrong code carries `details: { attemptsRemaining }`.
- **1b** is capped at 5 resends with a 60-second cooldown between them;
  inside the cooldown it is `429 OTP_RESEND_TOO_SOON` with
  `details: { retryAfterSeconds }`. A resend rotates the code — the previous
  one stops working — and gives it a fresh set of attempts.
- Posting **1** again for an address that already has a live code is treated
  as a resend, not a restart: inside the cooldown the details are updated but
  the code already in the inbox keeps working. This is what stops `/auth/signup`
  being looped to mail-bomb an address.
- Unlike **4**, a send failure on **1**/**1b** is reported
  (`502 EMAIL_SEND_FAILED`) rather than swallowed. Signup already reveals
  whether an address is registered via `EMAIL_TAKEN`, so there is no
  enumeration to protect — only a customer waiting for mail that is not coming.
- There is **no admin signup**. Admins come from the seed script.
- Login is the same endpoint for admins; the response carries `user.role` and
  the frontend decides where to redirect. The role guard on the API is what
  actually protects `/admin/*`.
- **4** always returns the same `200` body whether or not the email exists, so
  it cannot be used to enumerate accounts. Likewise **2** never distinguishes
  "no such user" from "wrong password".
- Reset tokens are random, stored hashed, expire in 30 minutes and are
  single-use. A reused token returns `INVALID_TOKEN`.
- `/auth/*` is rate limited, with a stricter limit on **1a**, **2** and **4**.

## 2. Profile and addresses

| #   | Method | Path                            | Auth | Request                | Response `data` | Errors          |
| --- | ------ | ------------------------------- | ---- | ---------------------- | --------------- | --------------- |
| 7   | PATCH  | `/profile`                      | user | `UpdateProfileRequest` | `User`          | –               |
| 8   | POST   | `/profile/addresses`            | user | `CreateAddressRequest` | `User`          | –               |
| 9   | PATCH  | `/profile/addresses/:addressId` | user | `UpdateAddressRequest` | `User`          | `404 NOT_FOUND` |
| 10  | DELETE | `/profile/addresses/:addressId` | user | –                      | `User`          | `404 NOT_FOUND` |

Notes:

- All four return the **whole updated `User`**, so the client refreshes its
  auth state from one source instead of patching it locally.
- `UpdateProfileRequest` has only `name` and `phone`. `email` and `role` are
  absent by design so neither can be mass-assigned.
- Setting `isDefault: true` clears the flag on the user's other addresses.

## 3. Products (public)

`Product` carries `hsnCode` (tariff heading, 4/6/8 digits) and `gstRate` (a
whole percentage from `GST_RATES`) alongside `price`. Both are admin-editable
and are **snapshotted onto order items**, so reclassifying a product later
cannot restate an invoice already issued. `price` is net of GST.


| #   | Method | Path              | Auth | Request                    | Response              | Errors          |
| --- | ------ | ----------------- | ---- | -------------------------- | --------------------- | --------------- |
| 11  | GET    | `/products`       | –    | `ProductListQuery` (query) | Paginated `Product[]` | –               |
| 12  | GET    | `/products/:slug` | –    | –                          | `Product`             | `404 NOT_FOUND` |
| 13  | GET    | `/categories`     | –    | –                          | `string[]`            | –               |

Notes:

- `ProductListQuery`: `q`, `ids`, `category`, `minPrice`, `maxPrice` (rupees),
  `sort` (`newest` \| `price_asc` \| `price_desc` \| `name_asc`), `page`,
  `pageSize` (max 60, default 12).
- `ids` is a comma-separated list of product ids and is how the cart resolves
  its lines in one request. When it is present the other filters are ignored,
  and ids that no longer exist are omitted rather than erroring — that is how a
  deleted product drops out of a stale cart.
- The landing page's "new arrivals" rail and a product page's "related" rail
  are both this route too (`?sort=newest&pageSize=8` and
  `?category=…&pageSize=5`); neither needs an endpoint of its own.
- `q` searches the Product text index on name + description.
- Only `isActive: true` products are listed or fetched here. An inactive
  product is a `404` on **12**, not a `403` — it should look like it never
  existed. A malformed slug is also a `404` rather than a validation error: a
  product URL can be mistyped or followed from a stale link, and both mean the
  same thing to the person reading the page.
- `inStock` is a boolean the admin toggles; we do not track stock counts. An
  out-of-stock product is still listed and still has a page — it just cannot be
  ordered.

## 4. Orders (user)

| #   | Method | Path          | Auth | Request                  | Response              | Errors                                                                                   |
| --- | ------ | ------------- | ---- | ------------------------ | --------------------- | ---------------------------------------------------------------------------------------- |
| 14  | POST   | `/orders`     | user | `CreateOrderRequest`     | `CreateOrderResponse` | `400 OUT_OF_STOCK`, `400 PRODUCT_INACTIVE`, `404 NOT_FOUND`, `502 PAYMENT_GATEWAY_ERROR` |
| 15  | GET    | `/orders`     | user | `OrderListQuery` (query) | Paginated `Order[]`   | –                                                                                        |
| 16  | GET    | `/orders/:id` | user | –                        | `Order`               | `404 NOT_FOUND`                                                                          |
| 16a | GET    | `/orders/:id/payment` | user | –              | `CreateOrderResponse` | `404 NOT_FOUND`, `409 ORDER_NOT_PAYABLE`                                                 |
| 16b | GET    | `/orders/:id/invoice` | user | –              | `application/pdf`     | `404 NOT_FOUND`, `409 INVOICE_NOT_AVAILABLE`                                             |

Notes:

- **14** is the heart of the payment rules (CLAUDE.md section 6.1). The request
  carries **only** `items: { productId, quantity }[]` and an address. The
  server loads each product, rejects any that is inactive or not `inStock`,
  computes `amount` from **DB prices**, and stores item + address snapshots.
  **Any price, rate or total in the request is ignored.**
- **14** also computes GST. Product prices **exclude** GST, so `amount` is the
  net subtotal plus tax plus a round-off to a whole rupee — not the sum of the
  lines. The full breakdown is stored on the order as `tax` and returned with
  it:

  | Field                      | Unit         | Meaning                                       |
  | -------------------------- | ------------ | --------------------------------------------- |
  | `tax.subtotal`             | whole rupees | Net value of the lines, before GST            |
  | `tax.taxKind`              | –            | `intra_state` (CGST+SGST) or `inter_state` (IGST) |
  | `tax.placeOfSupply`        | –            | Two-digit GST state code of the address       |
  | `tax.taxPaise`             | **paise**    | Total GST; always cgst + sgst + igst          |
  | `tax.cgstPaise` / `sgstPaise` / `igstPaise` | **paise** | The split                    |
  | `tax.roundOffPaise`        | **paise**    | Adjustment to a whole rupee, −49…+50          |

  The invariant, which `computeOrderTax` in `@store/shared` guarantees and the
  tests assert: `subtotal × 100 + taxPaise + roundOffPaise === amount × 100`.

  Paise appear **only** in these fields and in `items[].taxPaise`. Everything
  else is whole rupees, as CLAUDE.md section 5 requires — GST on a whole-rupee
  price simply is not a whole rupee, so it is held in a finer integer rather
  than a float.

  Place of supply is the delivery address's state, which is why
  `addressInputSchema.state` is validated against a fixed list of Indian
  states rather than being free text. An unrecognised state is a `400`.
- **14** creates the Order as `pending`, then the Razorpay order, then stores
  `razorpayOrderId`.
- **16** returns `404`, not `403`, when the order belongs to another user, so
  order ids cannot be probed.
- **16a** reopens Checkout for an order that was created but never paid —
  the customer closed the modal or their card was declined. It returns the
  same shape as **14**, so the frontend feeds either into Checkout unchanged.
  Without it there is no way back to a `pending` order: **14** would create a
  second one and strand the first forever.
  - It **reuses** the existing `razorpayOrderId` rather than creating another,
    so a retry lands on the Razorpay order the webhook already knows about,
    and the amount stays the one computed from DB prices at **14**.
  - Payable means `pending` or `failed` — the same set `markOrderPaid` accepts,
    shared via `isPayable()` so the two cannot drift. Anything else is
    `409 ORDER_NOT_PAYABLE`, as is an order whose Razorpay order was never
    created.
  - Scoped to the signed-in user like **16**, so someone else's order is a
    `404`.
- **16b** returns the GST tax invoice as a PDF (`Content-Disposition:
  attachment`, `Cache-Control: private, no-store`). It is rendered by the API,
  never the browser: an invoice is a record of what was charged, so its number,
  tax split and totals come from the database.
  - Available only once an invoice has been **issued**, which happens the first
    time an order is marked paid. Before that, `409 INVOICE_NOT_AVAILABLE`.
    `refunded` orders still have one — a refund does not unmake the sale.
  - Invoice numbers are `BE/<FY>/<0001>`, sequential within the Indian
    financial year and allocated by an atomic counter, so two orders paid at
    the same instant cannot share one. Scoped to the caller like **16**.

## 5. Payments

| #   | Method | Path                 | Auth    | Request                | Response `data`         | Errors                                   |
| --- | ------ | -------------------- | ------- | ---------------------- | ----------------------- | ---------------------------------------- |
| 17  | POST   | `/payments/verify`   | user    | `VerifyPaymentRequest` | `VerifyPaymentResponse` | `400 INVALID_SIGNATURE`, `404 NOT_FOUND` |
| 18  | POST   | `/webhooks/razorpay` | webhook | raw Razorpay event     | `{ "received": true }`  | `400 INVALID_SIGNATURE`                  |

Notes:

- **17** recomputes `HMAC-SHA256("<razorpay_order_id>|<razorpay_payment_id>",
RAZORPAY_KEY_SECRET)` and compares it **timing-safely**. It only accepts the
  signed-in user's own order.
- **18** is **the source of truth**. It is mounted with `express.raw` _before_
  the JSON parser, because the signature is verified against the raw body.
  It handles `payment.captured`, `order.paid` and `payment.failed`.
- Both **17** and **18** call **one shared service function** to mark an order
  paid, so the two paths cannot diverge. That function is idempotent:
  processing the same event twice must not double-update the order.
- **18** must be able to complete an order even if **17** never runs (user
  closed the tab). **18** always returns `200` once the signature is valid,
  including for an event it has already seen — a non-2xx makes Razorpay retry.
- Nothing is decremented on payment, because there are no stock counts. The
  only availability check is the `inStock` flag at order creation (**14**).

## 6. Support

| #   | Method | Path       | Auth     | Request                 | Response `data`   | Errors             |
| --- | ------ | ---------- | -------- | ----------------------- | ----------------- | ------------------ |
| 19  | POST   | `/support` | optional | `SupportMessageRequest` | `MessageResponse` | `429 RATE_LIMITED` |

Notes:

- Rate limited. Saves a `SupportMessage` and emails it to `EMAIL_FROM`.
- If a valid token is present the message is linked to that user, but the route
  works signed out too.

## 7. Admin — products and uploads

| #   | Method | Path                  | Auth  | Request                             | Response `data`       | Errors                                            |
| --- | ------ | --------------------- | ----- | ----------------------------------- | --------------------- | ------------------------------------------------- |
| 20  | GET    | `/admin/products`     | admin | `ProductListQuery` (query)          | Paginated `Product[]` | –                                                 |
| 21  | POST   | `/admin/products`     | admin | `CreateProductRequest`              | `Product`             | `409 SLUG_TAKEN`                                  |
| 21a | GET    | `/admin/products/:id` | admin | –                                   | `Product`             | `404 NOT_FOUND`                                   |
| 22  | PUT    | `/admin/products/:id` | admin | `UpdateProductRequest`              | `Product`             | `404 NOT_FOUND`, `409 SLUG_TAKEN`                 |
| 23  | DELETE | `/admin/products/:id` | admin | –                                   | `MessageResponse`     | `404 NOT_FOUND`                                   |
| 24  | POST   | `/admin/uploads`      | admin | `multipart/form-data`, field `file` | `UploadImageResponse` | `400 FILE_TOO_LARGE`, `400 UNSUPPORTED_FILE_TYPE` |

Notes:

- **20** differs from **11**: it returns inactive products too, since the admin
  needs to see and edit them. Its `q` is a plain substring match across name,
  slug and category rather than the text index, so a mid-word search like
  "18650" finds what an admin expects. `sort`, `minPrice` and `maxPrice` behave
  as they do on **11**; `ids` is ignored, since resolving a cart is a
  storefront concern.
- **21a** is how the edit screen loads one product. It must return inactive
  products as well, which is why it cannot reuse **12**.
- **21** derives `slug` from `name` when it is omitted, and guarantees
  uniqueness.
- **24** takes images only, max 5MB, via multer memory storage → Cloudinary,
  and returns `{ url, publicId }`. Removing an image from a product deletes it
  from Cloudinary by `publicId`.

## 8. Admin — users and orders

| #   | Method | Path                       | Auth  | Request                       | Response                 | Errors                                           |
| --- | ------ | -------------------------- | ----- | ----------------------------- | ------------------------ | ------------------------------------------------ |
| 25  | GET    | `/admin/users`             | admin | `AdminUserListQuery` (query)  | Paginated `AdminUser[]`  | –                                                |
| 26  | GET    | `/admin/orders`            | admin | `AdminOrderListQuery` (query) | Paginated `AdminOrder[]` | –                                                |
| 27  | GET    | `/admin/orders/:id`        | admin | –                             | `AdminOrder`             | `404 NOT_FOUND`                                  |
| 28  | PATCH  | `/admin/orders/:id/status` | admin | `UpdateOrderStatusRequest`    | `AdminOrder`             | `404 NOT_FOUND`, `409 INVALID_STATUS_TRANSITION` |
| 28a | GET    | `/admin/orders/:id/invoice` | admin | –                            | `application/pdf`        | `404 NOT_FOUND`, `409 INVOICE_NOT_AVAILABLE`     |

Notes:

- `AdminUser` is a `User` plus `orderCount`. Password hashes are never
  returned, here or anywhere.
- **26** `q` matches order id or customer email.
- **28** only permits the moves in `ADMIN_ORDER_STATUS_TRANSITIONS`
  (`shared/src/order.ts`), which the admin dropdown is also built from:

  | From                              | Admin may move to                  |
  | --------------------------------- | ---------------------------------- |
  | `pending`                         | `cancelled`                        |
  | `paid`                            | `shipped`, `cancelled`, `refunded` |
  | `shipped`                         | `delivered`, `cancelled`           |
  | `delivered`                       | `refunded`                         |
  | `cancelled`, `failed`, `refunded` | — (terminal)                       |

  `paid` and `failed` are reached only through the payment flow, never by an
  admin. Delivery is arranged manually, so `shipped` and `delivered` are the
  admin recording what they did outside the app. Refunds are issued from the
  Razorpay dashboard for the MVP; **28** only records the resulting status.
- **28a** is **16b** without the per-customer scope: the same tax invoice, for
  any order.

## 9. Health

| #   | Method | Path      | Auth | Request | Response `data` | Errors |
| --- | ------ | --------- | ---- | ------- | --------------- | ------ |
| 29  | GET    | `/health` | –    | –       | `HealthStatus`  | –      |

Used by Render's health check and by uptime monitoring. Phase 5 adds a DB
connectivity check.

---

## Route count

33 routes: 6 auth, 4 profile, 3 public products, 5 user orders, 2 payments,
1 support, 6 admin products/uploads, 5 admin users/orders, 1 health.
