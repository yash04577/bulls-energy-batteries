# api/requests — the API, by hand

A `.http` collection covering all 30 routes in `shared/API.md`. It is the
known-good reference for the API: when something misbehaves once the web app is
wired up in Phase 3, run the same call here. If it works here and not there,
the bug is in the frontend wiring, not the API.

## Running it

In VS Code, install **REST Client** (`humao.rest-client`). Each `###` block
gets a "Send Request" link above it. Responses open in a side panel.

JetBrains IDEs run these files natively, with no plugin.

## Order of use

`@token` and `@adminToken` are filled in from login responses, so run those
first:

1. `auth.http` → **Sign up** or **Log in**, copy `data.token` into `@token`
   at the top of `http-client.env.json`.
2. For anything under `/admin`, run `seed:admin` first, then **Log in as
   admin** and copy that token into `@adminToken`.

```bash
# from the repo root
pnpm --filter @store/api seed:products   # 24 products
pnpm --filter @store/api seed:admin      # needs ADMIN_SEED_* in api/.env
pnpm --filter @store/api dev
```

Ids are not hardcoded. Run the list request above a detail request and paste an
id from its response — the comment above each one says which.

## Files

| File | Routes |
| --- | --- |
| `auth.http` | 1–6 — signup, login, me, forgot/reset/change password |
| `profile.http` | 7–10 — profile and saved addresses |
| `products.http` | 11–13 — catalogue, product detail, categories |
| `orders.http` | 14–16 — place an order, order history |
| `payments.http` | 17–18 — verify a payment, the webhook |
| `support.http` | 19 — the public contact form |
| `admin.http` | 20–28 — products, uploads, users, orders |
| `errors.http` | the failure paths: validation, auth, 404s, tampering |

`http-client.env.json` holds `baseUrl` and the two tokens.
