# AegisNet — AI-Based Cyber Attack Monitoring & Network Traffic Prediction Dashboard

**AegisNet** is an academic cybersecurity monitoring and network traffic analytics platform built around a hardened Python Flask REST API and an enterprise-styled React Security Operations Centre (SOC) dashboard. Trained on over `2.01 million` deduplicated network flow records from the **CIC-IDS2017** benchmark dataset, AegisNet performs two-stage intrusion detection (binary attack detection + 15-class threat categorization), 1-minute aggregate network bandwidth forecasting, reproducible held-out model evaluation, persistent SQLite analysis history, and automated A4 PDF security report generation.

> **Project Status**: Completed academic cybersecurity prototype with documented scope boundaries and limitations (not intended for unhardened production internet deployment without authentication and live packet-capture ingestion).

---

## Project Overview

- **Problem Statement**: Security teams face high-dimensional network flow logs where manual inspection is slow, class imbalance obscures rare intrusions (such as Web Attacks and Infiltration), and raw ML notebooks lack operational visibility, audit persistence, and executive reporting.
- **Project Objectives**:
  1. Preprocess and deduplicate CIC-IDS2017 flows into an aligned, leak-free `46`-feature numerical schema.
  2. Train and evaluate two-stage LightGBM intrusion classifiers alongside a time-series bandwidth forecaster.
  3. Serve real-time CSV flow analysis through a validated, error-safe Flask API.
  4. Persist completed analysis summaries in SQLite and export structured A4 PDF security reports.
  5. Present all telemetry, confusion matrices, and forecasts in a modern dark SOC React dashboard.

---

## Key Features

- **Binary Attack Detection (Level 1)**: LightGBM Gradient Boosting classifier separating `BENIGN` vs `ATTACK` flows (`99.89%` test accuracy, `99.96%` attack recall).
- **Multiclass Attack Classification (Level 2)**: Class-balanced LightGBM Random Forest categorizing detected threats across `15` classes (`BENIGN` + `14` attack types including `DDoS`, `DoS Hulk`, `PortScan`, `Bot`, `FTP-Patator`, `SSH-Patator`, and `Web Attacks`).
- **Network Traffic Volume Forecasting**: `RandomForestRegressor` predicting next 1-minute aggregate network volume (`MB/min`) using temporal, lag, and rolling features (explicitly separated from attack probability).
- **Hardened CSV Analysis Workflow**: Content inspection (binary magic/null-byte rejection), `100 MB` / `500,000`-row bounds, duplicate/extra column handling, vectorized sentinel/`Inf`/`NaN` imputation, and safe JSON error responses.
- **Model Performance & Evaluation Module**: Held-out test benchmarks, `2×2` and `15×15` interactive confusion matrix heatmaps, per-class precision/recall/F1 table highlighting low-recall classes (`< 80%`), and a `516`-interval actual vs. predicted regression chart.
- **Persistent SQLite Analysis History**: Automatic post-inference saving of completed CSV analyses with search, attack category filtering, date filtering, sorting, pagination, detail inspection, and safe deletion.
- **Downloadable PDF Security Reports**: Multi-page A4 reports generated via ReportLab + Matplotlib containing cover page, executive summary, dataset metadata, embedded detection/traffic charts, model reference benchmarks, and analyst disclaimer.

---

## Technology Stack

| Layer | Technologies Used (Verified in Repository) |
| :--- | :--- |
| **Frontend** | React 18, React Router v6, Tailwind CSS, Recharts, Lucide React, esbuild / Vite |
| **Backend** | Python 3.10+ (tested on 3.14), Flask, Flask-CORS, Werkzeug |
| **Machine Learning** | scikit-learn, LightGBM, pandas, NumPy, joblib, PyArrow |
| **Database** | SQLite (`sqlite3` with WAL journaling and parameterized queries) |
| **PDF & Charting** | ReportLab, Matplotlib, Pillow |
| **Dataset** | CIC-IDS2017 (8 raw flow captures, `2.83M` raw rows / `2.52M` deduplicated flows) |

---

## System Architecture

```mermaid
flowchart LR
    CSV["CSV Upload"] --> Prep["Data Preprocessing & 46-Feature Selection"]
    Prep --> Bin["Level 1: Binary Classification (GBDT)"]
    Bin --> Multi["Level 2: Multiclass Classification (Balanced RF)"]
    Multi --> API["Flask REST API & SQLite History"]
    TS["1-Min Traffic Parquet"] --> Forecast["Traffic Prediction (RF Regressor)"]
    Forecast --> API
    API --> React["React SOC Dashboard & PDF Reports"]
```

For full Level 0/1 Data Flow, Use Case, Activity, and ML Inference diagrams, see [SYSTEM_ARCHITECTURE.md](file:///c:/Users/kpate/OneDrive/Documents/AegisNet/docs/SYSTEM_ARCHITECTURE.md).

---

## Project Structure

```text
AegisNet/
├── backend/
│   ├── app.py                      # Flask app factory, logging, security headers, error handlers
│   ├── config.py                   # Paths, upload & row limits
│   ├── requirements.txt            # Backend Python dependencies
│   ├── routes/                     # Blueprints: health, dashboard, prediction, traffic, history
│   ├── scripts/
│   │   └── evaluate_models.py      # Reproducible held-out test evaluation generator
│   ├── services/                   # ModelService, PreprocessingService, AnalyticsService,
│   │                               # TrafficService, EvaluationService, HistoryService, ReportService
│   └── utils/
│       └── validation.py           # CSV file extension, size, encoding & content validation
├── frontend/
│   ├── index.html
│   ├── package.json                # React 18, Recharts, Tailwind CSS, Lucide, esbuild, Vite
│   ├── server.js                   # Tailwind + esbuild watcher + /api proxy server (:3000)
│   └── src/
│       ├── components/             # Navbar, FileUploadModal, ConfusionMatrixHeatmap, DownloadReportButton, ui/
│       ├── pages/                  # Dashboard, ThreatDetection, TrafficPrediction, Analytics,
│       │                           # ModelPerformance, AnalysisHistory, AnalysisDetail, About
│       └── services/api.js         # Fetch wrappers & safe JSON/Blob handling
├── models/                         # Saved .joblib models, preprocessing/ artifacts & evaluation JSONs
├── notebooks/                      # 01_Data_Inspection -> 04_Traffic_Prediction notebooks
├── reports/                        # Cross-dataset & class-weight validation reports
├── docs/                           # Technical documentation & B.Tech Final Project Report
├── tests/
│   └── test_aegisnet_backend.py    # Automated unittest backend integration & security suite
├── data/
│   └── README.md                   # Local raw/ & processed/ parquet directory guide
└── README.md
```

---

## Installation & Setup

### 1. Clone the Repository
```bash
git clone <your-repository-url>
cd AegisNet
```

### 2. Create & Activate Python Virtual Environment
Windows (PowerShell):
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```
Linux / macOS:
```bash
python3 -m venv .venv
source .venv/bin/activate
```

### 3. Install Backend Dependencies
```bash
pip install -r backend/requirements.txt
```

### 4. Start the Flask Backend (`http://127.0.0.1:5000`)
```bash
python backend/app.py
```

### 5. Install Frontend Dependencies
In a second terminal:
```bash
cd frontend
npm install
```

### 6. Start the Frontend Server (`http://127.0.0.1:3000`)
```bash
cd frontend
node server.js
```

### 7. Open the Dashboard
Open **http://127.0.0.1:3000** in your browser.

---

## Usage Guide

1. **Uploading & Analyzing a CSV**: Click **Analyze CSV** in the top navigation bar and select any CIC-IDS2017-compatible CSV containing the `46` required flow features. Results update Dashboard, Threat Detection, and Analytics immediately and are saved automatically to SQLite.
2. **Threat Detection (`/threats`)**: Inspect binary/multiclass totals, category share bars, and search/filter individual sample flow predictions. Classifier probability confidence is clearly separated from heuristic severity labels.
3. **Traffic Prediction (`/traffic`)**: View actual vs. next 1-minute predicted network bandwidth (`MB/min`) and historical throughput trends. *(Forecasts network volume only, not attack likelihood.)*
4. **Model Performance (`/models`)**: Inspect held-out test metrics, `2×2` and `15×15` confusion matrix heatmaps, per-class recall weaknesses, and the `516`-interval regression actual vs. predicted chart.
5. **Analysis History & PDF Reports (`/history` & `/history/:id`)**: Search by filename, filter by attack category or UTC date range, inspect saved snapshots without re-running models, delete individual records, or click **Download PDF Report** to export an A4 report.

---

## Evaluation Results (Held-Out Test Splits Only)

Metrics below are verified by [evaluate_models.py](file:///c:/Users/kpate/OneDrive/Documents/AegisNet/backend/scripts/evaluate_models.py) and stored in `models/evaluation_report.json`:

### Binary Classification (`test.parquet`, `504,473` flows)
- **Model**: `binary_gradient_boosting.joblib` (LightGBM GBDT)
- **Accuracy**: `99.89%` | **Precision (ATTACK)**: `99.39%` | **Recall (ATTACK)**: `99.96%` | **F1-Score (ATTACK)**: `99.67%`
- **Confusion Matrix (`[BENIGN, ATTACK]`)**: `TN = 418,772`, `FP = 525`, `FN = 34`, `TP = 85,142`

### Multiclass Classification (`test.parquet`, `504,473` flows, `15` classes)
- **Model**: `multiclass_random_forest_balanced.joblib` (LightGBM RF, `class_weight="balanced"`)
- **Overall Accuracy**: `99.87%` | **Weighted Precision**: `99.88%` | **Weighted Recall**: `99.87%` | **Weighted F1**: `99.87%`
- **Macro Recall**: `89.11%` (rare classes such as `Web Attack - Sql Injection`, `Web Attack - XSS`, `Web Attack - Brute Force`, and `Infiltration` exhibit lower recall between `50.00%` and `71.43%`)

### Traffic Forecasting (`network_traffic_timeseries.parquet`, latest `516` 1-min intervals)
- **Model**: `network_traffic_forecaster.joblib` (`RandomForestRegressor`)
- **MAE**: `16.56 MB` | **RMSE**: `56.72 MB` | **R² Score**: `0.2124`

---

## Documentation

- [System Architecture & Diagrams](file:///c:/Users/kpate/OneDrive/Documents/AegisNet/docs/SYSTEM_ARCHITECTURE.md)
- [Dataset Description](file:///c:/Users/kpate/OneDrive/Documents/AegisNet/docs/DATASET_DESCRIPTION.md)
- [ML Methodology & Evaluation](file:///c:/Users/kpate/OneDrive/Documents/AegisNet/docs/ML_METHODOLOGY.md)
- [REST API Documentation](file:///c:/Users/kpate/OneDrive/Documents/AegisNet/docs/API_DOCUMENTATION.md)
- [Installation & Startup Guide](file:///c:/Users/kpate/OneDrive/Documents/AegisNet/docs/INSTALLATION_GUIDE.md)
- [Testing & Verification Report](file:///c:/Users/kpate/OneDrive/Documents/AegisNet/docs/TESTING_REPORT.md)
- [B.Tech Final Project Report Outline](file:///c:/Users/kpate/OneDrive/Documents/AegisNet/docs/FINAL_PROJECT_REPORT.md)

---

## Known Limitations

- **Offline CSV Batch Processing**: Analyzes uploaded CSV files (`<= 100 MB`, `<= 500,000` rows) rather than live network interface packet capture.
- **Advisory Monitoring Only**: Does not perform automated firewall blocking or IPS/IDS packet dropping.
- **Dataset & Forecasting Constraints**: CIC-IDS2017 captures span weekday working hours (`08:00–17:00`) with synthetic attack bursts and severe minority-class imbalance, constraining 1-minute volume `R²` (`0.2124`) and rare-class recall.
- **Local/Demo Security Posture**: Endpoints have no user authentication or rate limiting and use permissive local CORS (`*`).

---

## Future Enhancements

- Real-time packet/flow streaming ingestion (e.g., Zeek / Suricata / Kafka).
- Role-based authentication (RBAC / JWT) and strict origin/rate-limit policies.
- Automated alerting webhooks and SIEM integration.
- Containerized multi-worker deployment (Gunicorn + Nginx + PostgreSQL).
- Sequence-aware deep forecasting architectures trained on continuous multi-week enterprise traffic.
