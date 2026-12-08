# Test Report

## Executed verification

### Backend

Command:

```powershell
cd server
npm test
```

Result: **63 passing**.

Coverage includes authentication, role authorization, customer and merchant ownership, checkout pricing, simulated payment state, inventory reservation, coupons, returns, admin moderation, audit logs and demo security.

### Catalogue import

Command:

```powershell
cd server
npm run import:products
```

Result: 1,465 source rows, 114 duplicates removed, 1,351 unique products imported. No invalid prices or ratings remained after parsing. Report: `server/data/imports/import-report.json`.

### Angular production build

Command:

```powershell
cd client
npm run build
```

Result: **Passed**. Angular 20 production bundle generated in `client/dist/client`.

## Not claimed

No browser e2e lifecycle run or live external payment test is claimed unless it is executed in the final environment.
