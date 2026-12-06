# Demo accounts and five-minute walkthrough

## Safety and setup

Demo credentials are fixed, public sample credentials. Use only a local or isolated demo database; never reuse these accounts or passwords in production. Set `DEMO_MODE=true` only in that environment, configure `MONGO_URI` and a private `JWT_SECRET`, then run `npm run seed --prefix server`. Seeding creates four approved merchants, sample catalog inventory, and customer personas. `POST /api/demo/reset` resets seeded marketplace fixtures and is intentionally disabled unless demo mode is enabled.

All seeded identities use `TradeTrustDemo!2026`:

| Role | Email | Purpose |
| --- | --- | --- |
| Merchant | `gadget@tradetrust.example` | Gadget Galaxy store, orders and product workflows |
| Merchant | `urban@tradetrust.example` | Urban Weave store |
| Merchant | `homenest@tradetrust.example` | HomeNest store |
| Merchant | `books@tradetrust.example` | PageTurner Books store |
| Customer | `ravi.low@tradetrust.example` | Low illustrative score persona |
| Customer | `ananya.mid@tradetrust.example` | Medium illustrative score persona |
| Customer | `kabir.high@tradetrust.example` | High illustrative score persona |

The signup path below creates a fresh customer; sample customer accounts are useful for comparing credit profiles.

## Five-minute guided script

1. **0:00–0:45 — Customer signup.** Open `/signup`, create a customer account, and point out that merchant signup is a separate role. Use a throwaway email for repeat demos.
2. **0:45–1:30 — Browse and cart.** Open the marketplace, add an item (the demo inventory includes a OnePlus Nord CE 3 Lite), then open the bag and review the illustrative price and item count.
3. **1:30–2:30 — Checkout.** Enter a demo delivery address, select “Pay in full,” check eligibility, review the order, and place it. Payment is simulated; do not enter a real payment credential.
4. **2:30–4:15 — Merchant lifecycle.** In another browser profile, sign in as `gadget@tradetrust.example`. In Merchant workspace → Orders, accept the new order, mark it packed, enter an illustrative tracking ID, ship it, and mark it delivered.
5. **4:15–5:00 — Customer update.** Return to the customer session, open `/workspace/orders`, refresh if needed, and show the delivered status. Point out that the order status event also feeds customer notifications/score history.

Use a different private/incognito window for the merchant so its login session does not replace the customer's browser session. For an automated replay, install the Playwright browser with `npm run e2e:install --prefix client`, then run the stack with demo mode and MongoDB enabled before `npm run e2e --prefix client`.
