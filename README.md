# TradeTrust

TradeTrust is a credit-aware commerce experience built on the original Node.js, Express, MongoDB, and Socket.IO backend, with its React client replaced by an Angular 20 application. Customers can review their score profile, explore payment eligibility before checkout, track orders and installment plans, and talk to the profile assistant. Merchant and administrator workspaces consume the existing backend routes.

## Technology

- **Frontend:** Angular 20, TypeScript, standalone components, Angular Router, reactive forms, HttpClient, RxJS, SCSS, Socket.IO client
- **Backend:** Node.js, Express 5, MongoDB, Mongoose, JWT, Socket.IO
- **Tests:** Angular CLI/Karma/Jasmine and the backend Mocha suite

Frontend and backend dependencies are installed independently; there is no shared root package manifest.

## Project structure

```text
client/
  public/                 Static assets
  src/app/core/           API models, HTTP services, guards, interceptor
  src/app/data/           Product presentation types and catalogue data
  src/app/features/       Home, authentication, shop, customer, merchant,
                          administrator, and Socket.IO assistant screens
  src/app/layout/         Authenticated workspace shell
  src/environments/       Frontend API and Socket.IO URLs
  package.json
server/
  config/                 Backend configuration and server-owned product prices
  controllers/            Existing Express controllers
  lib/                    Scoring, installment, identity, notification, and AI logic
  middleware/             JWT, request context, response envelope, errors, and validation
  models/                 User, Customer, Merchant, order, score, and plan schemas
  routes/                 Existing API routes
  scripts/                Admin setup, account-link migration, and diagnostics
  services/               Existing backend services
  tests/                  Mocha and Supertest backend tests
  validators/             Existing Joi schemas
  package.json
  .env.example
```

The original React client is not included. The backend source has been migrated without its original `.env` file or installed `node_modules`.

## Requirements

- Node.js 20.19+ (Node.js 22 is recommended)
- npm
- A reachable MongoDB instance (local MongoDB or MongoDB Atlas)
- A Gemini API key only if the AI assistant should use Gemini; the backend adapter supports its configured fallback behavior

## Configuration

### Backend

```powershell
cd server
Copy-Item .env.example .env
```

Edit `server/.env` and set at least:

```dotenv
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/tradetrust
JWT_SECRET=replace-with-a-long-random-secret
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=use-a-unique-password-of-at-least-8-characters
CLIENT_URL=http://localhost:4200
CLIENT_URLS=http://localhost:4200,http://127.0.0.1:4200
GEMINI_API_KEY=
LOG_LEVEL=debug
```

`MONGO_URI` and `JWT_SECRET` are required at server startup. Production `JWT_SECRET` values must be at least 32 characters. `ADMIN_EMAIL` and `ADMIN_PASSWORD` are only needed when creating or reseeding the administrator account; keep them private and never commit `.env` or put production credentials in frontend configuration. The backend validates required configuration before connecting and reports missing values clearly.

The backend permits the Angular development origins (`localhost:4200` and `127.0.0.1:4200`) by default. Add the deployed frontend origin to `CLIENT_URLS` for other environments.

### Frontend

The API and Socket.IO origins are configured in [`client/src/environments/environment.ts`](./client/src/environments/environment.ts):

```ts
apiUrl: 'http://localhost:5000/api',
socketUrl: 'http://localhost:5000'
```

Change these values for a deployed backend. Angular environment values are compiled into the browser bundle and must not contain secrets.

## Installation and startup

Open two terminals from the project root.

**Backend terminal:**

```powershell
cd server
npm install
npm run dev
```

The API listens on `http://localhost:5000` after it connects to MongoDB.

To create an administrator and link existing customer/merchant records to their login accounts, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `server/.env`, then run once:

```powershell
cd server
npm run seed
```

The seed operation is idempotent for account links. It will not promote an existing customer or merchant account into an administrator. To create or rotate only the administrator credentials later, run `npm run create-admin`. Public signup accepts only customer and merchant roles; administrator accounts are provisioned through these scripts.

The public marketplace reads products from MongoDB. Its merchant-owned inventory endpoints use the merchant linked to the caller's JWT; product writes do not accept a client-supplied merchant ID. Mongo product IDs use server-side pricing, stock reservation, and one order per merchant, with eligibility based on that merchant's policy. Legacy catalogue orders remain supported for compatibility; the Angular checkout still presents the first order after a multi-merchant checkout and does not yet provide the complete per-store payment decision flow.

`npm run seed` also creates four approved demo stores, 42 sample products, three customer profiles with different scores, past demo orders, and verified reviews. Demo account passwords are reset to `TradeTrustDemo!2026` when an account is first created; seed execution is blocked in production. Change or remove these demo credentials before exposing a non-production environment publicly.

API JSON responses use `{ success, data, message, code }`; legacy root-level response fields are retained for existing consumers during migration. Errors have a common envelope and request ID, and the server applies Helmet, compression, and rate limiting to `/api/auth`.

**Frontend terminal:**

```powershell
cd client
npm install
npm start
```

Open `http://localhost:4200`. To create a production frontend bundle, run `npm run build` in `client`; output is written to `client/dist/client`.

## Features

- Public landing page, API-backed approved-store marketplace, server search/filter/pagination, product details and store pages, persistent cart, and checkout
- Customer and merchant signup/login, bearer-token HTTP interceptor, protected routes, and role-based workspace navigation
- Customer score profile, backend-provided score history and recommendations, account boosters, notifications, orders, returns, and installment schedules/payments
- Live checkout eligibility checks and order creation against the existing scoring and order APIs
- Merchant portfolio metrics, customer details and actions, notifications, suspicious-activity review, pay-later threshold updates, and return decisions
- Administrator user directory and per-user order, score, and plan details
- Socket.IO Score Copilot connected to the existing backend chat event protocol
- Responsive layouts, loading/error/empty states, and reduced-motion-aware transitions
- Merchant workspace overview, paginated order decisions, stock-aware product management, and admin merchant approval queue
- Customer cancellation for placed, awaiting-review, or accepted orders; cancellation records history, restores reserved inventory, and flags paid orders for refund

Marketplace listing, product detail, reviews, categories, store pages, and Mongo-product checkout use the database-backed APIs. Multi-merchant orders are created separately and linked by a parent checkout ID. Remaining checkout work includes the full address/payment/review stepper, payment-intent retry flow, and confirmation and tracking views for every merchant order.

### Local demo accounts

Run `npm run seed` after configuring MongoDB and the admin credentials. The four approved demo merchant accounts and three demo customers use the shared local-only password `TradeTrustDemo!2026`:

| Role | Email |
|---|---|
| Merchant | `gadget@tradetrust.example` |
| Merchant | `urban@tradetrust.example` |
| Merchant | `homenest@tradetrust.example` |
| Merchant | `books@tradetrust.example` |
| Customer (low score) | `ravi.low@tradetrust.example` |
| Customer (medium score) | `ananya.mid@tradetrust.example` |
| Customer (high score) | `kabir.high@tradetrust.example` |

The admin account is created from `ADMIN_EMAIL` and `ADMIN_PASSWORD` and is not assigned a fixed demo credential.

## Feature-to-API mapping

All paths below are relative to the backend origin. The Angular app uses `environment.apiUrl` (default `http://localhost:5000/api`) for REST requests.

| Angular feature | Existing API contract |
|---|---|
| Sign up / sign in | `POST /api/auth/signup`, `POST /api/auth/login` |
| Customer overview, score history, profile, and recommendations | `GET /api/customers/:id/profile` |
| Customer scoring event history | `GET /api/score/events?customerId=:id` |
| Customer profile verification / boosters | `POST /api/customers/:id/boosters` |
| Notification center | `POST /api/customers/:id/notifications/:notificationId/read` |
| Orders, cancellation, and returns | `POST /api/orders`; `POST /api/orders/:id/cancel`; `POST /api/orders/:id/request-return` |
| Public marketplace API | `GET /api/products` (search, filters, sort, pagination); `GET /api/products/:slug`; `GET /api/products/:id/reviews`; `GET /api/products/categories`; `GET /api/merchants/store/:slug` |
| Merchant product inventory | `GET/POST /api/merchant/products`; `PATCH/DELETE /api/merchant/products/:id`; `POST /api/merchant/products/bulk-status`; `PATCH /api/merchant/products/:id/stock`; `GET /api/merchant/products/low-stock` |
| Checkout eligibility | `POST /api/score/realtime` with `{ cart: { items: [{ productId, qty }] }, paymentOption }`; the server prices catalog items |
| Installments | `GET /api/customers/:id/installments`; `POST /api/installments/:planId/pay` with `{ index }` |
| Merchant metrics and customer list | `GET /api/merchants/:merchantId/dashboard`; `GET /api/merchants/:merchantId/customers` |
| Merchant customer detail and actions | `GET /api/merchants/:merchantId/customers/:customerId/detail`; `POST /api/merchants/:merchantId/customers/:customerId/action`; `POST /api/merchants/:merchantId/customers/:customerId/notify` |
| Merchant risk and pay-later policy | `GET /api/merchants/:merchantId/suspicious`; `POST /api/merchant/threshold` |
| Merchant return queue | `GET /api/orders/returns/pending`; `POST /api/orders/:id/approve-return`; `POST /api/orders/:id/reject-return` |
| Merchant order status | `POST /api/order-status/:orderId/status` |
| Administrator directory and detail | `GET /api/admin/users`; `GET /api/admin/users/:userId` |
| Merchant applications | `GET /api/admin/merchants`; `PATCH /api/admin/merchants/:merchantId/review` |
| Merchant orders and products | `GET /api/merchant/orders`; `POST /api/merchant/orders/:id/:action`; merchant product routes under `/api/merchant/products` |
| Score Copilot | Socket.IO `chat:message` `{ prompt, customerId }`; receives `chat:reply` or `chat:error` |

Other routes preserved in the backend include the legacy score alias `POST /api/customers/:id/score`, booster route `POST /api/boosts/:booster`, score routes `GET /api/score/ping` and `GET /api/score/events`, the legacy `/api/merchant/customers` endpoints, and development-only `/seed` and `/dev/reset-db`. The Angular interface uses the profile response for customer score history and the newer `/api/merchants/:merchantId/...` routes for merchant views.

The marketplace API persists products and reviews in MongoDB. Public discovery returns only active, in-stock products from approved merchants; product writes are authenticated and scoped to the merchant linked to the JWT. Newly registered merchants receive a unique store slug and start in `pending` status. The administrator merchant-review API and queue are wired; full admin user, risk, moderation, settings, and audit-log workspaces remain outstanding.

## Testing

```powershell
cd server
npm test
```

```powershell
cd client
npm test
npm run build
```

The backend Mocha/Supertest suite covers signup roles/password policy, merchant identity and ownership, customer/plan ownership, administrator threshold access, customer ID joins, return ownership/scoring, server-authoritative pricing and eligibility, auth rate limits, boot validation, request IDs, and error envelopes. It uses `mongodb-memory-server` for isolated database tests. The Angular test suite currently covers application bootstrap; full browser journeys and Socket.IO behavior still require a configured MongoDB instance and running services.

## Interview demonstration flow

1. Start MongoDB, configure `server/.env`, then run `npm run dev` from `server`.
2. Run `npm start` from `client` and open the app at `http://localhost:4200`.
3. Create a customer account, browse the marketplace, add an item, and sign in if prompted.
4. At checkout, request a live eligibility decision, select an approved payment option, and submit an order.
5. Review the customer dashboard, score profile, booster state, order history, notifications, and installment plan.
6. Sign in with an operator-provisioned merchant account to inspect portfolio and risk data, take a customer action, and review a return request.
7. Sign in with an operator-provisioned admin account to inspect the user directory and a selected account's activity.
8. Use Score Copilot from a customer workspace to demonstrate the authenticated Socket.IO exchange.

## Existing backend caveats

The backend was retained rather than redesigned. Several limitations discovered during the migration remain in that source and should be addressed before production use:

- The public signup route accepts a role in the request, including `admin`; the Angular signup form only offers customer and merchant.
- Some `/api/merchants/:merchantId/...` handlers require a valid token but do not enforce merchant role or account ownership. Client-side guards are navigation controls, not server-side authorization.
- The legacy `POST /api/admin/merchant/:merchantId/threshold` route has no auth middleware and is intentionally not called by the Angular UI; the UI uses the role-protected `/api/merchant/threshold` route instead.
- Installment lookup/payment routes do not consistently verify that the requested customer or plan belongs to the authenticated user.
- The admin controller queries score/order/plan records using a user ID even though customer profiles have separate IDs, so returned admin activity may be incomplete.
- Order creation can persist an order before rejecting invalid installment or pay-later eligibility.
- The source development seed endpoint is not used by the Angular client and is only mounted when `NODE_ENV=development`.

These are pre-existing backend behaviors, not changes introduced by the Angular migration.
