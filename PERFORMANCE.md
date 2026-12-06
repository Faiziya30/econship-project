# Performance and MongoDB index review

## How to measure

Use the same Node major version and isolated database for repeatable comparisons. Record Angular output bundle sizes and Chrome Network/Lighthouse traces for the same route, device profile, and cache state. API latency should be measured from the deployed region with Atlas and API in nearby regions. This repository does not claim an SLA; collect a baseline before changing query or cache behavior.

```powershell
npm run build --prefix client
npm run test:coverage --prefix server
npm run test:coverage --prefix client
npm run e2e --prefix client
```

Angular production build budgets are configured in `client/angular.json`: 500 kB initial-bundle warning / 1 MB error, and 4 kB component-style warning / 8 kB error. Treat warnings as an optimization signal rather than raising the budget without profiling. For API checks, use browser DevTools, Render request logs, and Atlas Performance Advisor; do not benchmark production by running destructive demo reset endpoints.

## Index review

Schemas define these query-oriented indexes. Mongoose creates missing schema indexes when auto-indexing is enabled; production deployments that disable `autoIndex` should create the listed indexes explicitly during a controlled migration window. Review `db.collection.getIndexes()` before applying them; avoid dropping custom indexes or creating duplicates blindly.

| Collection / index | Query served |
| --- | --- |
| `orders { merchantId: 1, status: 1, createdAt: -1 }` | Merchant inbox filtered by status and sorted newest-first |
| `orders { customerId: 1, createdAt: -1 }` | Customer order history and recent-order queries |
| `orders { parentCheckoutId: 1, customerId: 1 }` | Authenticated checkout-group lookup |
| `orders { orderNumber: 1 }` unique+sparse | Order number lookup; retain existing unique behavior |
| `products` text index; `{ merchantId: 1, status: 1, createdAt: -1 }` | Catalog search and merchant inventory (already declared) |
| `scoringevents { processed: 1, createdAt: 1 }` | Oldest unprocessed scoring event polling |
| `scoringevents { customerId: 1, createdAt: -1 }` | Customer score-event timeline |
| `installmentplans { customerId: 1, status: 1, dueDate: 1 }` | Customer-specific plan list and status filters |
| `installmentplans { status: 1, dueDate: 1 }` | Scheduler/admin filters over active or pending plans |
| `installmentplans { orderId: 1 }` | Plan lookup when a merchant accepts an order |
| `carts { customerId: 1 }` unique | One server-side cart per customer (already declared) |
| `addresses { customerId: 1, isDefault: 1 }` | Saved/default addresses (already declared) |
| `notifications { customerId: 1, createdAt: -1 }` | Customer notification list, newest first |
| `merchantcustomerprofiles { merchantId: 1, customerId: 1 }` unique | Merchant-scoped customer profile (already declared) |
| `paymentintents` idempotency/status/expiry indexes | Checkout idempotency and pending-payment expiry (already declared) |

The multi-field order indexes intentionally match the equality-filter, sort, then range access pattern. The old single-field `parentCheckoutId` index was consolidated into its customer-scoped compound index. Do not add a standalone `status` index without query-plan evidence. Before rollout, inspect index sizes and production query plans using `explain("executionStats")`; index builds consume disk, memory, and write capacity. Avoid `syncIndexes()` in production because it can drop indexes not present in the current schema.

## Reliability and follow-up

The HTTP server now drains Socket.IO connections, waits for the scoring worker/current reminder run, and closes MongoDB on SIGINT/SIGTERM. Monitor shutdown duration and connection-pool usage. If API and worker load grow independently, split them into separately scaled processes with an explicit worker lease/queue before increasing replica count; the current reminder timer runs once per API process.
