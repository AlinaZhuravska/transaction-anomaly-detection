# Multi-Model Transaction Anomaly Detection

<div align="center">

**Unsupervised ML for detecting unusual banking transaction behaviour**

![Status](https://img.shields.io/badge/Status-Hackathon_MVP-success?style=flat-square)
![Learning](https://img.shields.io/badge/Learning-Unsupervised-blue?style=flat-square)
![Models](https://img.shields.io/badge/Models-3-orange?style=flat-square)
![Output](https://img.shields.io/badge/Output-Anomaly_Ranking-purple?style=flat-square)

</div>

---

## Overview

The system detects unusual patterns in banking transactions using **unsupervised machine learning**.

It does **not** rely on predefined fraud rules or labelled fraud examples.

Instead, three independent models learn transaction behaviour from the available account history and rank transactions according to how unusual they appear.

> [!IMPORTANT]
> An anomaly is **not automatically fraud**.  
> The system highlights transactions that may deserve further human investigation.

---

## Core Idea

Instead of trusting a single anomaly detector, the system compares **three different ML perspectives**:

| Model | What it detects |
|---|---|
| **Isolation Forest** | Global outliers and unusual combinations of transaction features |
| **Local Outlier Factor (LOF)** | Transactions that differ from similar nearby transactions |
| **PCA Reconstruction** | Transactions that do not fit the common structure learned from the dataset |

```mermaid
flowchart TD
    A[Transaction Data] --> B[Preprocessing]
    B --> C1[Isolation Forest]
    B --> C2[Local Outlier Factor]
    B --> C3[PCA Reconstruction]

    C1 --> D[Score Normalisation]
    C2 --> D
    C3 --> D

    D --> E[Consensus Anomaly Score]
    E --> F[Anomaly Ranking]
    F --> G[Apertus Explanation]
    G --> H[Human Analyst]
```

---

## Multi-Model Consensus

Each model produces its own anomaly score.

Because the three algorithms use different score scales, their raw results are converted into **percentile rankings between 0 and 1**.

The final score is calculated as:

**Consensus Score = (Isolation Forest + LOF + PCA) / 3**

The result is stored as:

`consensus_anomaly_score`

> [!NOTE]
> The consensus score represents **relative unusualness inside the dataset**.  
> It is **not a fraud probability** and should not be presented as one.

A higher score means that the transaction is considered more unusual by the ensemble.

---

## Model Agreement

In addition to the consensus score, the system shows how many models independently consider the transaction highly unusual.

Example:

**3 / 3 models agree**

This indicates strong agreement between the three anomaly detection approaches.

Another transaction may show:

**1 / 3 models agree**

This means the models interpret the transaction differently.

> [!TIP]
> Model disagreement is useful information.  
> Instead of hiding uncertainty, the UI can explicitly recommend **human review**.

---

## Dataset

The current hackathon prototype uses **261 transactions from a 2025 account history**.

Available fields include:

| Field | Description |
|---|---|
| `name` | Transaction / merchant name |
| `type` | expense, income or transfer |
| `source_id` | Source account identifier |
| `source_label` | Source account label |
| `target_id` | Target identifier |
| `target_label` | Target label |
| `transaction_date` | Transaction date |
| `value_date` | Value date |
| `amount` | Transaction amount |
| `currency` | Transaction currency |
| `status` | Transaction status |
| `exchange_rate` | Exchange rate |
| `base_amount` | Amount in base currency |
| `base_currency` | Base currency |
| `description` | Optional description |

Transaction types:

- `expense`
- `income`
- `transfer`

No fraud or anomaly labels are available.

This makes the task suitable for **unsupervised anomaly detection**.

---

## Preprocessing

The preprocessing layer converts raw banking data into a numerical representation that the ML models can understand.

It includes:

- numerical feature scaling;
- categorical one-hot encoding;
- date conversion;
- removal of empty or constant columns.

Dates can be represented using neutral calendar features such as:

- `month`
- `day_of_week`
- `day_of_month`

> [!IMPORTANT]
> Preprocessing does **not** define business anomaly rules such as:
>
> `amount > 5000 = anomaly`
>
> The models learn unusual patterns from the transaction data themselves.

---

## Output

For every transaction, the ML module returns:

```json
{
  "isolation_score": 0.94,
  "lof_score": 0.88,
  "pca_score": 0.91,
  "consensus_anomaly_score": 0.91,
  "anomaly_rank": 1,
  "model_agreement": 3
}
```

### Output Meaning

| Field | Meaning |
|---|---|
| `isolation_score` | Relative anomaly ranking from Isolation Forest |
| `lof_score` | Relative anomaly ranking from LOF |
| `pca_score` | Relative anomaly ranking from PCA |
| `consensus_anomaly_score` | Combined score from all three models |
| `anomaly_rank` | Position among the most unusual transactions |
| `model_agreement` | Number of models that strongly agree: 0–3 |

---

## Explainability with Apertus

Machine learning is responsible for **detecting anomalies**.

Apertus v1.5 is used only as an optional **explanation layer**.

The LLM receives structured information after the ML analysis and converts technical model output into a short, human-readable explanation.

Example:

> **Why was this transaction highlighted?**  
> All three anomaly detection models ranked this transaction as highly unusual compared with the surrounding transaction history.

> [!CAUTION]
> Apertus does **not** decide whether a transaction is anomalous.  
> It must not calculate the anomaly score or invent fraud conclusions.

---

## Architecture

```text
CSV Transaction Data
        ↓
Preprocessing
        ↓
┌──────────────┬──────────────┬──────────────┐
│ Isolation    │ LOF          │ PCA          │
│ Forest       │              │ Reconstruction│
└──────────────┴──────────────┴──────────────┘
        ↓
Score Normalisation
        ↓
Consensus Anomaly Score
        ↓
Anomaly Ranking + Model Agreement
        ↓
Apertus Explanation
        ↓
Frontend Visualisation
        ↓
Human Analyst
```

---

## Tech Stack

| Area | Technology | Purpose |
|---|---|---|
| **Language** | Python | ML implementation |
| **Data** | pandas, NumPy | Data loading and transformation |
| **Machine Learning** | scikit-learn | Isolation Forest, LOF and PCA |
| **API Integration** | FastAPI backend | Exposes ML results to the frontend |
| **AI Explanation** | Apertus v1.5 API | Human-readable explanations |

---

## ML Module Structure

```text
ml/
├── __init__.py
├── anomaly_detector.py
├── preprocessing.py
├── ensemble.py
│
├── models/
│   ├── __init__.py
│   ├── isolation_forest.py
│   ├── lof.py
│   └── pca.py
│
├── tests/
│   └── test_smoke.py
│
└── README.md
```

The backend only needs to call:

```python
from ml import detect_anomalies

result = detect_anomalies(df)
```

---

## Hackathon MVP Goals

- [x] No labelled fraud data required
- [x] No hard-coded fraud thresholds
- [x] Three independent anomaly detection approaches
- [x] Normalised anomaly ranking
- [x] Multi-model consensus
- [x] Model agreement indicator
- [ ] Apertus explanation integration
- [ ] Frontend anomaly visualisation
- [ ] End-to-end demo

---

## Important Limitations

> [!WARNING]
> The prototype detects **unusual transaction behaviour**, not confirmed fraud.

The system is designed as a **decision-support tool**.

Final judgement remains with a human analyst.

---

<div align="center">

**One model can be wrong. Three perspectives make anomalies easier to investigate.**

</div>
