# UCI Default of Credit Card Clients Dataset

## Attribution

This project uses the UCI **Default of Credit Card Clients** dataset:

- Source: https://archive.ics.uci.edu/dataset/350/default%2Bof%2Bcredit%2Bcard%2Bclients
- DOI: 10.24432/C55S3H
- Records: 30,000
- Target: `default payment next month`
- Licence: CC BY 4.0

The original dataset contains repayment history and financial records from Taiwan. It is not an Indian credit dataset and must never be presented as a live lending model for TradeTrust customers.

## Local dataset location

Place the official workbook at:

```text
server/data/raw/default_of_credit_card_clients.xls
```

The attached workbook was extracted to this location for local research. Raw and generated model directories are ignored by Git.

## Download instructions

1. Open the UCI dataset page.
2. Download the official XLS/Excel data archive.
3. Extract `default of credit card clients.xls`.
4. Copy it to `server/data/raw/default_of_credit_card_clients.xls`.
5. Run:

```powershell
cd server
npm run train:risk-model
```

If the file is missing, the training script exits with `DATASET_MISSING` and a clear instruction.

## Preprocessing

- Official XLS sheet headers are mapped from the workbook's array rows.
- Records with malformed numeric features or invalid target values are excluded.
- Duplicate records are identified from complete row identity and reported.
- `ID`, `SEX`, `AGE`, `EDUCATION` and `MARRIAGE` are excluded from prediction.
- 19 financial features remain: credit limit, six repayment-status features, six bill amounts and six previous-payment amounts.
- Numeric values are 1st/99th-percentile clipped and standardised using training-split mean and standard deviation.
- A reproducible stratified 70/15/15 train/validation/test split uses seed 2026.
- The original workbook is never modified.

## Limitations

This dataset is historical and demographic/social-context data is excluded from the predictive feature set. Fairness and geographic limitations must be kept separate from model claims. The model is suitable for a technical research lab only, not real credit approval.
