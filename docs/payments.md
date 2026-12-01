# payments.md — the Razorpay flow

How a payment works in this app, why it is built this way, and how to test it
end to end against Razorpay's test mode.

The rules this implements are CLAUDE.md section 6; the routes are 14, 17 and 18
in `shared/API.md`.

---

## 1. The flow

```
browser                        API                           Razorpay
   │                            │                               │
   │  POST /orders              │                               │
   │  { items, address }        │                               │
   ├───────────────────────────►│                               │
   │                            │ look up products, check       │
   │                            │ active + inStock, sum the     │
   │                            │ DB prices                     │
   │                            │ create Order (pending)        │
   │                            │                               │
   │                            │  orders.create(amount,        │
   │                            │  receipt = our order id)      │
   │                            ├──────────────────────────────►│
   │                            │◄──────────────────────────────┤
   │                            │ store razorpayOrderId         │
   │ { orderId, razorpayOrderId,│                               │
   │   amount, currency, keyId }│                               │
   │◄───────────────────────────┤                               │
   │                                                            │
   │  open Checkout with keyId + razorpayOrderId                │
   ├───────────────────────────────────────────────────────────►│
   │                         customer pays                      │
   │◄───────────────────────────────────────────────────────────┤
   │  { razorpay_order_id, razorpay_payment_id,                 │
   │    razorpay_signature }                                    │
   │                            │                               │
   │  POST /payments/verify     │                               │
   ├───────────────────────────►│ verify HMAC, mark paid        │
   │◄───────────────────────────┤                               │
   │                            │                               │
   │                            │   POST /webhooks/razorpay     │
   │                            │◄──────────────────────────────┤
   │                            │ verify HMAC over raw body,    │
   │                            │ mark paid (idempotent)        │
```

**The webhook is the source of truth.** `/payments/verify` is the fast path
that lets the confirmation page say "paid" immediately. If the customer closes
the tab the moment they pay, `/payments/verify` never runs and the webhook
completes the order on its own.

---

## 2. What the server will not take from the client

`POST /orders` accepts **only** `{ productId, quantity }[]` and an address.
There is no price field in `createOrderRequestSchema`, so a price sent anyway
is dropped by Zod before any of this code runs — and the amount is recomputed
from database prices regardless.

The amount is exactly `Σ (price × quantity)`. No shipping, no discounts
(CLAUDE.md section 5). Everything is whole integer rupees; only the call to
Razorpay converts to paise, because its API requires them.

Each line is stored as a **snapshot** of the product at purchase time, so
renaming or repricing a product later cannot rewrite an order's history.

---

## 3. The two signatures

They use **different secrets**. Mixing them up is the most common way to get a
working-looking flow that rejects every real payment.

| | `/payments/verify` | `/webhooks/razorpay` |
| --- | --- | --- |
| Secret | `RAZORPAY_KEY_SECRET` | `RAZORPAY_WEBHOOK_SECRET` |
| Signed payload | `<razorpay_order_id>\|<razorpay_payment_id>` | the raw request body |
| Arrives in | the request body | the `X-Razorpay-Signature` header |

Both are HMAC-SHA256, hex encoded, compared with `crypto.timingSafeEqual` so a
forged signature cannot be refined by measuring how long the rejection takes.

The webhook route is mounted with `express.raw` **before** the JSON body parser
(see `api/src/app.ts`). The signature covers the exact bytes Razorpay sent;
parsing and re-serialising the JSON would change spacing and key order, and
every signature would fail.

---

## 4. Idempotency

Both paths call one function — `markOrderPaid` in
`api/src/services/payment-service.ts` — so they cannot drift apart. It is safe
to call twice, in either order, from both paths at once.

It works by making the check and the write a single atomic `findOneAndUpdate`:

- **State.** The update only matches an order that is still payable, so a
  second call matches nothing and cannot overwrite `paidAt`.
- **Event.** A webhook event id already in `webhookEventIds` excludes the order
  from the match, so a redelivery is a no-op. The id is recorded even when the
  order was already paid, so a later redelivery is still recognised.

An order is payable from `pending` **or** `failed`. The second one matters:
Razorpay fires `payment.failed` per *attempt*, and a customer whose card is
declined often retries on the same Razorpay order. If a failed first attempt
locked the order, that successful retry would take their money and leave the
order unpaid.

An order that is `cancelled` or `refunded` is never resurrected by a late
payment. That logs at error level — the money is real, so a person needs to
refund it from the dashboard.

The webhook always answers `200` once the signature is valid, including for
events it ignores and orders it does not recognise. Any other status makes
Razorpay retry, and retrying will not conjure up an order that is not here.

---

## 5. Testing it locally with ngrok

Razorpay has to reach your machine to deliver webhooks, so the API needs a
public URL.

### 5.1 Configure

In `api/.env` (never `.env.example` — that file is committed):

```
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxx
RAZORPAY_WEBHOOK_SECRET=         # filled in at step 5.3
```

Keys come from the Razorpay dashboard under **Settings → API Keys**, with the
dashboard in **Test Mode**. The API logs a loud warning at boot if
`RAZORPAY_KEY_ID` is not a `rzp_test_` key.

### 5.2 Start the API and a tunnel

```bash
pnpm --filter @store/api dev      # terminal 1
ngrok http 4000                   # terminal 2
```

ngrok prints a forwarding URL like `https://a1b2c3d4.ngrok-free.app`.

### 5.3 Register the webhook

Dashboard → **Settings → Webhooks → Add New Webhook**:

- **URL** — `https://<your-ngrok-subdomain>.ngrok-free.app/webhooks/razorpay`
- **Secret** — invent a long random string, and put the same value in
  `RAZORPAY_WEBHOOK_SECRET` in `api/.env`
- **Active events** — `payment.captured`, `order.paid`, `payment.failed`

Restart the API after editing `.env`.

> The ngrok URL changes every restart on the free plan. Update the webhook URL
> in the dashboard each time, or the deliveries go nowhere.

### 5.4 Pay

Create an order through the API (or the web app once Phase 3 connects it), open
Checkout with the returned `razorpayOrderId` and `keyId`, and pay with a test
card:

| Card | Outcome |
| --- | --- |
| `4111 1111 1111 1111` | succeeds |
| `5104 0600 0000 0008` | succeeds (Mastercard) |
| `4000 0000 0000 0002` | fails — use this to exercise `payment.failed` |

Any future expiry, any CVV, any name. For UPI, `success@razorpay` succeeds and
`failure@razorpay` fails.

### 5.5 Check it worked

- The API log shows `Order marked paid` with the order id.
- Dashboard → **Settings → Webhooks → the webhook → Recent Deliveries** shows a
  `200`. A `400` there means the signature did not match: almost always the
  wrong secret, or the raw-body mounting order having been changed.
- In Atlas, the order has `status: "paid"`, a `paidAt`, a `razorpayPaymentId`,
  and the delivered event ids in `webhookEventIds`.

### 5.6 Prove the parts that matter

Worth doing by hand once, because these are the paths that do not show up in
normal clicking:

1. **The webhook alone completes an order.** Pay, then close the tab before the
   confirmation page loads, so `/payments/verify` never fires. The order should
   still reach `paid`.
2. **Redelivery is a no-op.** In the dashboard, resend a delivered event. The
   order's `paidAt` must not change.
3. **A tampered amount changes nothing.** Send `POST /orders` with a `price` or
   `amount` field in the body. The order's amount must come from the database.

---

## 6. Going live

Not yet — CLAUDE.md section 6.8 says test mode until explicitly agreed. When
that happens: swap in live keys, register the webhook against the real API URL
(not ngrok), and re-register the webhook secret. Razorpay also reviews the
policy pages before activating a live account, which is why `/terms`,
`/privacy`, `/refund-policy` and `/contact` need their real content first — see
`docs/PROGRESS.md`.
