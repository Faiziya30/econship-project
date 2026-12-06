# TradeTrust Credit Risk Research Model Card

## Purpose

A transparent logistic-regression baseline for the UCI Default of Credit Card Clients research dataset. It is visible only in the administrator Risk Lab and is not connected to live TradeTrust checkout eligibility.

## Training data

- Source: UCI C55S3H
- 30,000 records
- Target: next-month default
- Geographic population: historical Taiwan records
- Excluded: ID and demographic fields sex, age, education and marital status

## Features

Credit limit; six repayment-status values; six monthly bill amounts; six previous-month payment amounts.

## Method

- Reproducible seed: 2026
- Stratified 70/15/15 split
- 1st/99th percentile clipping
- Training-split mean and standard deviation normalisation
- Logistic regression trained with batch gradient descent
- Classification threshold selected on validation data by maximum F1

## Real generated metrics

The latest local official-dataset run produced:

- Accuracy: 0.7702
- Precision: 0.4824
- Recall: 0.5387
- F1: 0.5090
- ROC-AUC: 0.7165
- PR-AUC: 0.4987
- Majority-class baseline accuracy: 0.7788
- Selected threshold: 0.25

These values are generated metrics, not invented values. Retraining replaces these measurements using the official local workbook and the same reproducible split.

## Explainability

For each prediction, Express returns the estimated default probability, a low/medium/high label, model version and strongest coefficient contributions after standardisation. The UI also explains whether each feature increases or decreases the model score.

## Limitations

- Historical population and country mismatch
- No real-world calibration for Indian customers
- Not causal evidence
- Missing or extreme values may affect quality
- No demographic fairness guarantees
- Logistic performance can change with retraining data or preprocessing

## Intended use

Academic, demonstrative and research-only use. It must not approve or decline loans, BNPL orders or real credit applications.
