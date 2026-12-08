# Product Dataset

TradeTrust imports the public **Amazon Product Intelligence** catalogue.

- Source: https://github.com/thanhmaitran/amazon-product-intelligence
- Catalogue file: `data/raw/amazon.csv`
- Records in the source: 1,465 rows; 1,351 unique products after deduplicating `product_id`
- Licence: MIT
- Values: Amazon India products, prices in Indian rupees, categories, ratings and images

## Import

Place or download `amazon.csv`, then run:

```powershell
cd server
npm run import:products
# Optional explicit source file:
node scripts/importProducts.js C:\path\to\amazon.csv
```

The script reads the CSV, validates prices and ratings, normalizes pipe-separated categories, removes duplicate product IDs, checks image URL syntax, creates an approved catalogue merchant if needed, and bulk-upserts products.

## INR and source attribution

- Imported selling and list prices are parsed as INR.
- The source does not add a new currency to the database; TradeTrust stores all catalogue prices as INR.
- Product records retain `source.provider`, `source.sourceId`, `source.sourceUrl`, `source.licence`, and `source.importedAt`.
- Re-import is additive and does not overwrite `$setOnInsert` fields. Admin or merchant edits remain authoritative.

The generated report is written to `server/data/imports/import-report.json`.
