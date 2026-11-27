# Pulse Bank

**Less data noise. More clarity. Act in time.**

A functional banking prototype combining financial analytics, explainable transaction anomaly detection and Human-Centred Design.

| Project | Details |
| --- | --- |
| Team | BeLikeGrace |
| Event | BärnHäckt 2026 |
| Challenge | Beyond the List |
| Challenge partner | PostFinance |
| Status | Functional prototype using demonstration data |

## About Pulse Bank

Pulse Bank explores how digital banking can help people understand their transaction data and recognise changes that deserve attention.

For private customers, the application provides a financial overview and contextual explanations of unusual transactions. For corporate users, it brings transaction analysis and machine learning evidence into a dedicated review workspace.

The project began with requirements engineering and Figma prototypes. The team developed components in parallel using Angular, React, Java and Python, then integrated the private and corporate experiences into one Angular application with support from ChatGPT.

## Explore the Prototype

- [Interactive Figma prototype](https://www.figma.com/design/Ya6x87NjBicYPclFYHGsID/Anomaly-Detection?node-id=80-192)
- Run the application locally using the [Getting Started](#getting-started) instructions.
- Open [Pulse Bank](http://localhost:4200/login) after starting the services and select a private or corporate client experience.

The login screen is a demonstration client selector backed by session storage.

## Banking Experiences

### Private Banking

The private workspace helps customers understand their financial behaviour and review transactions that need attention.

- Personal dashboard, accounts and transaction history
- Cash flow and activity summaries
- Transaction details with explainable anomaly indicators
- Transaction review and confirmation
- Subscription overview and recommendations

Transaction analysis uses transparent rules and contextual factors. The Java banking API requests scores from the Python analytics service and maps the results into the frontend data contract. If the Python service is unavailable or rejects a request, Java falls back to its own analysis.

### Corporate Banking

The corporate workspace demonstrates how a company user can investigate unusual transactions with supporting model evidence.

- Demonstration company directory and account navigation
- Transaction anomaly review
- Transaction details and human-readable explanations
- Evidence from complementary anomaly detection models
- Analysis of the included Account3 dataset and compatible CSV uploads

The current corporate API uses a fixed fictional company directory for Nivo AG and an Account3 demonstration dataset. CSV uploads are limited to 5 MB and must contain Account3.

## Analytics & Explainability

### Corporate anomaly detection

The corporate pipeline combines three unsupervised methods:

| Method | Analytical approach |
| --- | --- |
| Isolation Forest | Isolation-based anomaly detection |
| Local Outlier Factor (LOF) | Local density comparison |
| Principal Component Analysis (PCA) | Reconstruction error |

Data preprocessing includes median imputation and robust scaling. Individual model scores are normalised and combined into an ensemble result, with model evidence available for human review.

An anomaly score expresses relative unusualness within the analysed transaction history. It is **not a probability of fraud**.

### Additional liquidity analytics

The Python service in `backend/` also exposes a separate liquidity-analysis API with:

- Recurring cash flow detection
- Forecasts over 30, 60 or 90 days
- Forecast bands based on robust median/MAD statistics
- Deterministic what-if scenario recalculation
- Up to three evidence-based decision cards
- CSV transaction import

These API capabilities are separate from the integrated banking screens described above. See the [Python service documentation](backend/README.md) for endpoints and examples.

### Human control

Pulse Bank supports investigation and decision-making. It does not automatically classify transactions as fraudulent, execute payments or take financial action. Users review the evidence and retain control over their decisions.

## Architecture

The integrated application uses one Angular frontend and three backend services.

```mermaid
flowchart TD
    UI["Angular frontend · :4200"]
    JAVA["Java banking API · :8080"]
    PRIVATE["Python analytics API · :8000"]
    CORPORATE["Corporate Python API · :8001"]
    DATA["Account3 CSV data"]

    UI -->|"Private banking requests"| JAVA
    JAVA -->|"Transaction scoring"| PRIVATE
    UI -->|"Corporate analysis requests"| CORPORATE
    DATA --> CORPORATE
```

The Angular development proxy forwards private banking requests to Java and corporate requests to the corporate FastAPI service. Java calls the private analytics service internally.

An earlier standalone React corporate frontend remains in `frontend-company/`.

### Technology Stack

| Area | Technologies |
| --- | --- |
| Integrated frontend | Angular, TypeScript, HTML, CSS |
| Banking API | Java, Spring Boot |
| Analytics APIs | Python, FastAPI |
| Machine learning | scikit-learn, Isolation Forest, LOF, PCA |
| Data processing | pandas, NumPy |
| API integration | REST, JSON, OpenAPI |
| UX/UI | Figma, interactive prototyping |
| Validation tools | pytest, Maven test tooling, Vitest |
| Earlier corporate frontend | React, TypeScript, Vite |
| Containers | Docker; partial Docker Compose configuration |

## Requirements Engineering & UX

The team started by analysing the challenge, discussing requirements and developing an interaction concept before implementation.

The design work included:

1. Requirements elicitation and prioritisation
2. User needs, use cases and user flows
3. Low-fidelity prototypes for structure and interactions
4. High-fidelity designs and an interactive Figma prototype
5. Design review, development and integration

Information hierarchy, understandable analytical evidence and user control guided the interface design.

[Figma — Design & Interactive Prototype](https://www.figma.com/design/Ya6x87NjBicYPclFYHGsID/Anomaly-Detection?node-id=80-192)

## Repository Structure

| Path | Purpose |
| --- | --- |
| `frontend/` | Integrated Angular application |
| `backend-java/` | Spring Boot private banking API |
| `backend/` | Python transaction scoring and liquidity analytics API |
| `backend-company/` | Corporate ML anomaly detection API |
| `frontend-company/` | Earlier standalone React corporate prototype |
| `compose.yaml` | Partial container setup |
| `DOCKER.md` | Container documentation |

## Getting Started

### Prerequisites

- Git and repository access
- Python 3 with `venv` and `pip`
- Java 25
- Maven 3.6.3 or newer
- Node.js matching `frontend/package.json`: `^22.22.3 || ^24.15.0 || >=26.0.0`
- pnpm 11.19.0, as declared in `frontend/package.json`

The commands below use a POSIX shell. On Windows PowerShell, activate each Python environment with `.venv\Scripts\Activate.ps1`.

### Clone

```bash
git clone https://github.com/AlinaZhuravska/transaction-anomaly-detection.git
cd transaction-anomaly-detection
```

Run each service in a separate terminal, starting from the repository root.

### 1. Python analytics API — port 8000

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. Corporate ML API — port 8001

```bash
cd backend-company
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8001
```

### 3. Java banking API — port 8080

```bash
cd backend-java
mvn spring-boot:run
```

### 4. Angular frontend — port 4200

```bash
cd frontend
pnpm install
pnpm start
```

### Open the Application

| Service | URL |
| --- | --- |
| Pulse Bank | [localhost:4200/login](http://localhost:4200/login) |
| Java API health | [localhost:8080/health](http://localhost:8080/health) |
| Python analytics API docs | [localhost:8000/docs](http://localhost:8000/docs) |
| Corporate ML API docs | [localhost:8001/docs](http://localhost:8001/docs) |

**Docker:** the current `compose.yaml` defines only the `backend` and `frontend` services. It does not launch the complete integrated application. Use the separate service commands above for the full demo.

### Component Documentation & Checks

Installation details, API examples and validation commands are maintained in:

- [Angular frontend](frontend/README.md)
- [Java banking API](backend-java/README.md)
- [Python analytics API](backend/README.md)
- [Corporate ML API](backend-company/README.md)

## Limitations & Next Steps

Pulse Bank is a functional proof of concept originating from a hackathon. It uses demonstration datasets, simulated authentication and in-memory state. It is not ready for production banking operations.

Areas for further development include:

- Integration with banking infrastructure and live data
- Secure authentication, server-side authorisation and persistent storage
- Model validation, benchmarking and alert-quality evaluation
- Broader dataset and account support
- Integration of additional liquidity and scenario analytics into the shared interface
- Accessibility and usability testing
- Complete container orchestration, deployment and security hardening

## Team

**BeLikeGrace**

| Team member | Role |
| --- | --- |
| Miriam | Software Engineer |
| Alina Zhuravska | AI & ML Engineer |
| Oksana Radchuk | Requirements Engineer & UX/UI Designer |

The project combines software engineering, machine learning, requirements engineering and Human-Centred Design.

## Acknowledgements

Developed during **BärnHäckt 2026** for the **Beyond the List** challenge presented by **PostFinance**.

Thank you to the organisers, mentors and challenge partners for the opportunity to develop and present Pulse Bank.

---

**Beyond the transaction list.**

**Less data noise. More clarity. Act in time.**
