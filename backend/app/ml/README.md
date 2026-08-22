# MULTI-MODEL TRANSACTION ANOMALY DETECTION

Hackathon prototype for detecting unusual patterns in banking transactions using **unsupervised machine learning**.


---

# OVERVIEW

The system does NOT rely on predefined fraud rules or labelled fraud examples.

Instead, multiple unsupervised models independently learn patterns from the available transaction history and rank transactions according to how unusual they appear.

The goal is NOT to claim that a transaction is fraudulent.

The goal is to:

> IDENTIFY TRANSACTIONS THAT DIFFER FROM THE OBSERVED ACCOUNT BEHAVIOUR AND MAY DESERVE FURTHER INVESTIGATION.

The system is designed as a **decision-support tool with human oversight**.


---

# SUPPORTED ACCOUNT TYPES

The same ML engine is used for both PRIVATE and CORPORATE accounts.

However, the datasets are analysed independently.


## PRIVATE ACCOUNT

    File:
    jeanine_2025_Account1_2025.csv

    Transactions:
    264


## CORPORATE ACCOUNT

    File:
    jeanine_2025_Account3_2025.csv

    Transactions:
    261


IMPORTANT:

    THE TWO DATASETS ARE NOT COMBINED.

Each account is analysed against its own transaction behaviour.

This allows the same anomaly-detection architecture to work across different account types without creating account-specific fraud rules.


---

# MODELS

The prototype combines THREE independent anomaly-detection perspectives.


## 1. ISOLATION FOREST

Isolation Forest searches for transactions that can be isolated from the rest of the dataset relatively easily.

It is useful for identifying:

    • global outliers
    • unusual transaction combinations
    • behaviour that differs strongly from the overall dataset


Higher score:

    MORE UNUSUAL


---

## 2. LOCAL OUTLIER FACTOR — LOF

Local Outlier Factor compares each transaction with similar transactions in its local neighbourhood.

A transaction can therefore be unusual compared with similar transactions even when it is not globally extreme.

It is useful for detecting:

    • local anomalies
    • unusual behaviour inside otherwise similar transaction groups


Higher score:

    MORE UNUSUAL


---

## 3. PCA RECONSTRUCTION

PCA learns common relationships between the behavioural transaction features.

The model attempts to reconstruct each transaction from the learned structure.

Transactions that cannot be reconstructed well receive a higher reconstruction error.

It is useful for identifying:

    • unusual feature combinations
    • transactions that do not fit the general structural pattern


Higher score:

    MORE UNUSUAL


---

# BEHAVIOURAL FEATURES

The ML models currently receive 13 numerical behavioural features.

These features describe transaction behaviour.

They do NOT contain predefined anomaly labels or fraud rules.


## AMOUNT FEATURES

    log_amount

    amount_vs_counterparty_typical

    amount_vs_type_typical


## COUNTERPARTY BEHAVIOUR

    counterparty_frequency_log

    transactions_same_day

    same_counterparty_same_day

    counterparty_interval_regularity


## CALENDAR FEATURES

Month:

    month_sin
    month_cos

Day of week:

    day_of_week_sin
    day_of_week_cos

Day of month:

    day_of_month_sin
    day_of_month_cos


---

# RECURRING BEHAVIOUR

The feature:

    counterparty_interval_regularity

describes how consistently transactions with the same counterparty repeat over time.

For example, behaviour such as:

    approximately every 30 days
    approximately every 30 days
    approximately every 30 days

has low interval variation.

Irregular behaviour such as:

    after 3 days
    after 80 days
    after 7 days
    after 120 days

has higher interval variation.

The system does NOT contain rules such as:

    IF transaction == salary:
        normal

or:

    IF amount > 5000:
        anomaly

Instead, the ML models decide whether the combination of behavioural features is unusual.


---

# PREPROCESSING

The preprocessing layer converts raw transaction history into numerical behavioural features.

The current preprocessing includes:

    • amount normalization

    • logarithmic transformation of transaction amounts

    • comparison with typical counterparty amounts

    • comparison with typical amounts for the transaction type

    • counterparty frequency

    • same-day activity

    • repeated same-counterparty activity

    • counterparty recurrence regularity

    • cyclical calendar encoding

    • missing-value imputation

    • robust numerical scaling


Numerical features are scaled using:

    ROBUSTSCALER

Missing numerical values are handled using:

    SIMPLEIMPUTER
    strategy = median


IMPORTANT:

The current implementation does NOT use one-hot encoding.

Categorical information is used to build behavioural statistics, but categorical IDs themselves are not directly passed to the anomaly-detection models.


---

# CYCLICAL DATE ENCODING

Calendar values are represented using sine and cosine pairs.

This preserves cyclical relationships.

For example:

    December is close to January.

    Sunday is close to Monday.

The system uses:

    month_sin
    month_cos

    day_of_week_sin
    day_of_week_cos

    day_of_month_sin
    day_of_month_cos


---

# SCORE NORMALISATION

Isolation Forest, LOF and PCA produce scores on different numerical scales.

Their raw scores therefore cannot be directly compared.

Each model score is converted into a percentile ranking between:

    0 AND 1


Interpretation:

    HIGHER VALUE = MORE UNUSUAL RELATIVE TO THIS DATASET


Example:

    0.98

means that the transaction is located near the unusual end of the model's ranking.

It does NOT mean:

    98% FRAUD PROBABILITY


---

# MULTI-MODEL CONSENSUS

Each model independently produces an anomaly score.

After percentile normalisation, the system has:

    isolation_score

    lof_score

    pca_score


The final score is calculated using the MEDIAN:

    CONSENSUS SCORE
    =
    MEDIAN(
        ISOLATION FOREST,
        LOF,
        PCA
    )


The result is returned as:

    consensus_anomaly_score


WHY MEDIAN?

Using the median prevents a single model from dominating the final result.

Example:

    Isolation Forest = 0.98

    LOF              = 0.95

    PCA              = 0.20


The consensus is:

    0.95


Two models strongly identify unusual behaviour.

One model disagrees.

The disagreement is preserved instead of allowing the low PCA score to strongly reduce the final result.


---

# MODEL AGREEMENT

The response also contains:

    model_agreement


This value indicates how many models place the transaction approximately in the TOP 10% of their anomaly ranking.

Possible values:

    0
    1
    2
    3


Examples:

    model_agreement = 3

means:

    ALL 3 MODELS STRONGLY IDENTIFY THE TRANSACTION AS UNUSUAL


    model_agreement = 2

means:

    2 OF 3 MODELS STRONGLY IDENTIFY THE TRANSACTION AS UNUSUAL


    model_agreement = 1

means:

    ONLY 1 MODEL PRODUCES A STRONG ANOMALY SIGNAL


Model disagreement is NOT automatically an error.

Different models intentionally look for different types of unusual behaviour.

This disagreement can itself be useful information for a human analyst.


---

# ANOMALY RANK

Every transaction receives:

    anomaly_rank


Interpretation:

    RANK 1
    =
    strongest anomaly group

    RANK 2
    =
    next strongest anomaly group

    RANK 3
    =
    next group


Transactions with identical consensus scores can receive the same rank.

The ranking uses DENSE ranking.


Example:

    Transaction A → Rank 1
    Transaction B → Rank 1
    Transaction C → Rank 2


---

# OUTPUT

For every transaction, the ML module returns the original transaction fields plus ML analysis fields.


Example:

```json
{
    "name": "Swiss Intl. Airlines 2025-09-18",
    "type": "expense",
    "transaction_date": "2025-09-18",
    "amount": 1766.50,
    "currency": "CHF",

    "isolation_score": 0.98,
    "lof_score": 0.97,
    "pca_score": 0.12,

    "consensus_anomaly_score": 0.97,
    "model_agreement": 2,
    "anomaly_rank": 1
}