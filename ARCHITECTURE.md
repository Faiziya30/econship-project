# Architecture and order lifecycle

## Runtime architecture

```mermaid
flowchart LR
  Customer[Customer / Merchant browser] --> Angular[Angular 20 SPA]
  Angular -->|HTTPS JSON, JWT| API[Express API]
  Angular <-->|Socket.IO, JWT| Realtime[Socket.IO gateway]
  API --> Auth[JWT auth, role/ownership guards]
  Auth --> Domain[Checkout, catalog, orders, scoring, payments]
  Domain --> Mongo[(MongoDB / Mongoose)]
  Realtime --> Domain
  Worker[Scoring worker] --> Mongo
  Scheduler[Reminder / expiry scheduler] --> Mongo
  Domain --> Notify[Notifications and score events]
  Notify --> Mongo
  Notify --> Realtime
```

The browser is not authoritative for price, credit eligibility, order ownership, or merchant identity. The API resolves customer/merchant identities from the verified JWT, reads product prices and merchant policies from MongoDB, and persists the resulting checkout/order/score state. The scoring worker and reminder scheduler are background processes in the API process; shutdown drains them before closing MongoDB.

## Signup-to-delivery lifecycle

```mermaid
sequenceDiagram
  actor Customer
  participant UI as Angular storefront
  participant API as Express API
  participant DB as MongoDB
  actor Merchant
  Customer->>UI: Sign up as customer
  UI->>API: POST /api/auth/signup
  API->>DB: Create User + Customer + initial score
  API-->>UI: JWT and linked customerId
  Customer->>UI: Add catalog item to cart
  UI->>API: Preview eligibility and create checkout
  API->>DB: Price items, reserve inventory/credit, persist order
  API-->>UI: Checkout/order confirmation
  Merchant->>UI: Sign in and accept order
  UI->>API: Accept → pack → ship → deliver
  API->>DB: Transition history + notification + score event
  API-->>UI: Updated merchant order
  Customer->>UI: Open order history
  UI->>API: GET customer profile/orders
  API-->>UI: Delivered status and updated profile data
```

Checkout may split a basket into one order per merchant. For the demo lifecycle, the seeded Gadget Galaxy product is assigned to the Gadget Galaxy merchant account. Production deployment should use a separate Atlas database and real merchant onboarding rather than these public sample identities.
