# TradeTrust Repository Audit Report

Date: 2026-12-07

## Summary

The repository was audited in-place. The core application remains Angular 20, Express 5, MongoDB/Mongoose and Socket.IO. This report records the identified defects and implemented fixes.

| Severity | Issue | Affected area | Fix and test |
|---|---|---|---|
| High | Payment success calculations counted only `order.status === "paid"`, while successful simulated pay-now orders keep `status = "placed"` and set `paymentStatus = "paid"`. | `server/lib/scoringEngine.js`, `server/lib/customerInsights.js`, `server/controllers/orderStatus-controller.js` | Added `paymentLifecycle.isSuccessfullyPaid()` and used it in payment-success calculations. Regression test covers placed+paid and failed payment. |
| Medium | Merchant notification code could persist one notification through `pushNotification()` and then insert a second `Notification`. | `server/controllers/merchant-controller.js`, `server/lib/notifications.js` | Removed direct duplicate persistence; `pushNotification()` remains the single persistence and notification behavior path. |
| Medium | Homepage exposed a disabled newsletter form that could not work. | `client/src/app/features/home/home.component.ts` | Removed the disabled form and replaced it with an honest informational footer panel. |
| Medium | Risk model UI requires an administrator and actual saved model state. | `server/routes/adminRoute.js`, `client/src/app/features/admin/risk-lab.component.ts` | Added admin-only Risk Lab routes, empty states and real model loading/training/prediction APIs. |
| Medium | Raw UCI workbook required a custom official-XLS header mapping. | `server/scripts/trainRiskModel.js` | Implemented array-to-named-record conversion and official 30,000-record validation. |
| Low | Repository could accidentally commit generated model artifacts or raw data. | `.gitignore` | Added ignores for `server/data/raw/`, `server/data/processed/` and `server/data/models/`. |
| Medium | Risk inference did not apply the 1st/99th-percentile clipping recorded by the training pipeline, and malformed model metadata could produce invalid scores. | `server/lib/riskModel.js` | Inference now uses the training bounds and model loading validates its schema, coefficients, threshold, and preprocessing metadata. |
| Medium | The failed-payment detector used a threshold of three rather than more than three; the admin audit UI did not expose its existing actor filter. | `server/controllers/admin-controller.js`, admin dashboard | Corrected the threshold to four or more and added actor-ID filtering. Tests cover the boundary for failed payments and returns. |

## Security and ownership review

- Admin Risk Lab routes use `auth("admin")`.
- Payment prediction inputs are constrained to the stored feature schema and must be finite JSON numbers; inference applies the saved training-time clipping and normalization.
- Raw data and model files are outside public/static directories.
- Training is guarded against concurrent execution in the Express process.
- The risk model is explicitly separate from the authoritative rule-based TradeTrust checkout engine.
- Existing customer and merchant ownership checks remain required for customer, order and merchant resources.

## Tests

After fixes: 64 server tests pass. Angular unit tests and production build pass. Dataset training was executed against the official 30,000-record XLS and a model was generated locally.
