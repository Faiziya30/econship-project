# TradeTrust

TradeTrust is a demo-ready, credit-aware Indian marketplace built with Angular 20 and Node.js/Express 5. It combines merchant inventory, explainable credit decisions, simulated BNPL/pay-later checkout, orders, returns and an administrator console.

## Architecture

```mermaid
flowchart LR
  Browser[Angular 20 SPA] -->|REST / JWT| API[Express 5 API]
  Browser -->|Socket.IO| API
  API --> Mongo[(MongoDB)]
  API --> Payment[Simulated payment gateway]
  API --> Score[Credit decision and scoring engine]
  API --> Socket[Order and demo events]
```

## Order lifecycle

```mermaid
stateDiagram-v2
  [*] --> PaymentPending
  PaymentPending --> AwaitingReview: BNPL or installment
  PaymentPending --> Accepted: Pay now succeeded
  AwaitingReview --> Accepted
  AwaitingReview --> Rejected
  Accepted --> Packed
  Packed --> Shipped
  Shipped --> Delivered
  Delivered --> ReturnRequested
  ReturnRequested --> Returned
  ReturnRequested --> RejectedReturn
```

## Decision engine

The server evaluates a pure credit decision using customer score, merchant policy, payment option, cart value and credit limit. It returns `auto_approve`, `manual_review`, `deposit_required` or `decline`, together with reason codes such as `SCORE_BELOW_MIN`, `INSUFFICIENT_CREDIT_LIMIT`, `RECENT_LATE_PAYMENT` and `HIGH_RETURN_RATE`. The checkout preview is per merchant and no order is created. The selected decision and reasons are stored on `order.creditSnapshot`.

## Run locally

### Backend

```powershell
cd server
Copy-Item .env.example .env
npm install
npm run dev
```

Set `MONGO_URI`, `JWT_SECRET`, `CLIENT_URLS` and optionally `DEMO_MODE=true` in `server/.env`. Start MongoDB separately or use MongoDB Atlas.

### Frontend

```powershell
cd client
npm install
npm start
```

Open `http://localhost:4200`. API: `http://localhost:5000/api`; health: `http://localhost:5000/api/health`; docs: `http://localhost:5000/api/docs`.

## Run with Docker Compose

```powershell
$env:JWT_SECRET = 'replace-with-at-least-32-random-characters'
$env:DEMO_MODE = 'true'
docker compose up --build
```

This starts MongoDB, the API and an nginx-served Angular client on ports 27017, 5000 and 4200.

## Environment variables

| Variable | Required | Purpose |
|---|---:|---|
| MONGO_URI | Yes | MongoDB connection string |
| JWT_SECRET | Yes | JWT signing secret, 32+ characters in production |
| NODE_ENV | No | `development`, `test` or `production` |
| PORT | No | API port, default 5000 |
| CLIENT_URLS | No | Comma-separated allowed frontend origins |
| DEMO_MODE | No | Enables reset/persona/time demo endpoints |
| ADMIN_EMAIL | No | Initial admin account email |
| ADMIN_PASSWORD | No | Initial admin account password |
| PLATFORM_FEE_PERCENTAGE | No | Merchant payout fee fallback |
| GEMINI_API_KEY | No | Optional assistant provider key |

## Demo accounts

Run `npm run seed --prefix server` in an isolated/demo environment. Default password: `TradeTrustDemo!2026`.

- Low score customer: `ravi.low@tradetrust.example`
- Mid score customer: `ananya.mid@tradetrust.example`
- High score customer: `kabir.high@tradetrust.example`
- Merchant: `gadget@tradetrust.example`
- Administrator: account from `ADMIN_EMAIL` or the seeded CI environment

Test card: `4242 4242 4242 4242` succeeds. `4000 0000 0000 0002` and `4000 0000 0000 9995` simulate decline and insufficient funds.

## Five-minute interview demo

1. Reset demo data and open the low-score persona.
2. Add a product and request pay-later at checkout. Show the visible reason codes and alternative pay-now option.
3. Switch to the mid-score persona, place a merchant-review order and show the merchant credit panel.
4. Accept, pack, ship and deliver the order.
5. Open the customer order, request a return and demonstrate merchant approval/restock.
6. Advance demo time to show overdue and score effects, if seeded installment history is active.
7. Open admin risk and audit sections, then reset before the next presenter.

## Testing

```powershell
npm test --prefix server
npm test --prefix client
npm run build --prefix client
npm run e2e --prefix client
```

The server suite uses Mocha, Supertest and mongodb-memory-server. The browser suite should only run against isolated seeded demo data.

## Credit Risk Research Lab

Administrators can open `/workspace/admin/risk-lab` to inspect dataset metadata, train the logistic baseline, view real evaluation metrics and run sample predictions.

Place the official UCI XLS at `server/data/raw/default_of_credit_card_clients.xls`, then run:

```powershell
cd server
npm run train:risk-model
```

The 19-feature model excludes ID and demographic fields. It is an academic demonstration only and is not connected to TradeTrust checkout decisions. Raw data and model artifacts are Git-ignored. See `DATASET.md`, `MODEL_CARD.md` and `AUDIT_REPORT.md`.

## Known limitations and next steps

- Payments are simulated; no real Razorpay/Stripe settlement or signature verification is included.
- Email delivery, CSV product import and multer image upload are not implemented.
- Dark mode is not a demo requirement and was not implemented.
- PDF invoices are generated server-side for owner-only orders.
- Demo refunds and restock/credit restoration are account-record updates, not real financial transfers.
- Lighthouse, visual QA and every production accessibility claim require a running deployed environment and measured reports.

See `DEMO.md`, `ARCHITECTURE.md`, `DEPLOYMENT.md` and `PERFORMANCE.md` for demo, architecture and operations details.
