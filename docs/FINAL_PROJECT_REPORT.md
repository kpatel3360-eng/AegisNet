# AegisNet — Final B.Tech Project Report Outline

**Project Title**: AegisNet: AI-Based Cyber Attack Monitoring & Network Traffic Prediction Dashboard

---

## 1. Abstract
AegisNet is an academic cybersecurity monitoring and network traffic analytics prototype that combines supervised machine learning intrusion detection with short-horizon network bandwidth forecasting. Trained on `2,017,889` deduplicated network flow records from the benchmark **CIC-IDS2017** dataset and evaluated on `504,473` held-out test records, the system pairs a Level 1 LightGBM Gradient Boosting binary detector (`99.89%` accuracy, `99.96%` attack recall) with a class-balanced Level 2 LightGBM Random Forest multiclass classifier (`99.87%` overall accuracy, `99.87%` weighted F1 across 15 traffic classes) and a 1-minute aggregate Random Forest Regressor (`R² = 0.2124`, `RMSE = 56.72 MB`). A hardened Python Flask REST API exposes flow CSV analysis, SQLite analysis history persistence, held-out evaluation diagnostics, and automated ReportLab/Matplotlib A4 PDF security reporting through a dark Security Operations Centre (SOC) React dashboard.

---

## 2. Introduction
Modern enterprise networks generate high-volume packet flows where manual inspection of flow telemetry is infeasible. Security Operations Centres (SOCs) require automated triage tools capable of distinguishing normal traffic from volumetric attacks (e.g., DDoS, DoS Hulk), reconnaissance (PortScan), and application-layer intrusions (Web Attacks, Patator, Botnet), alongside visibility into aggregate bandwidth demand.

---

## 3. Problem Statement
1. Signature-based intrusion detection rules struggle to generalize across high-dimensional flow statistics and evolving attack variants.
2. Raw flow datasets exhibit severe class imbalance, redundant collinear attributes, duplicate rows, and sentinel/infinite values that degrade naive pipelines.
3. Academic ML prototypes often lack an integrated operational dashboard, persistent audit history, input validation hardening, transparent held-out evaluation reporting, and downloadable executive reports.

---

## 4. Objectives
- Inspect, clean, deduplicate, and select a compact, non-collinear numerical feature schema from CIC-IDS2017.
- Train and evaluate a two-stage cyber attack classification pipeline (binary detection + 15-class categorization).
- Build a 1-minute aggregate network traffic volume forecaster explicitly separated from attack prediction.
- Expose all capabilities through a hardened Flask REST API with SQLite analysis history and automated PDF report generation.
- Deliver a responsive, enterprise-styled React SOC dashboard with transparent model evaluation and testing documentation.

---

## 5. Literature Review
- **Benchmark Intrusion Datasets**: Sharafaldin et al. (2018) introduced CIC-IDS2017 to address shortcomings in older KDD'99 and NSL-KDD captures by providing labeled, realistic multi-day benign and attack flow statistics extracted via CICFlowMeter.
- **Tree-Based Tabular Intrusion Detection**: Gradient Boosted Decision Trees (LightGBM) and Random Forests consistently outperform linear baselines on tabular flow features due to non-linear decision boundaries and invariance to monotonic feature scaling.
- **Reference Papers Reviewed Locally** *(archived in local `Cyber Monitoring/` study folder)*:
  - *A Review of Cyber-Attack Methods in Cyber-Physical Power System*
  - *CPS-MT: A Real-Time Cyber-Physical System Monitoring Tool for Security Research*
  - *Cyber-Attack Monitoring and Detection using Machine Learning Techniques*
  - *Monitoring and Defense of Industrial Cyber-Physical Systems Under Typical Attacks*
  - *Real-Time Man in the Middle Attack Detection and Mitigation Using Neural Networks*

---

## 6. Existing System
Traditional academic demos and legacy monitoring setups typically suffer from:
- Single-notebook execution with no web API or interactive triage interface.
- Unvalidated CSV ingestion susceptible to malformed inputs, duplicate columns, and server error leakage.
- Mixing training accuracy with test evaluation or hiding minority-class recall drops behind aggregate accuracy.
- Ephemeral results with no persistent database history or exportable report artifact.

---

## 7. Proposed System
AegisNet introduces an end-to-end, full-stack prototype featuring:
- A deterministic 46-feature preprocessing pipeline shared between training and Flask inference.
- Two-stage LightGBM classification (`BENIGN` vs `ATTACK`, then 15-class categorization) plus a 16-feature Random Forest bandwidth volume regressor.
- Parameterized SQLite persistence (`analysis_history`) retaining analysis summaries without storing raw CSVs.
- Downloadable multi-page A4 PDF security reports generated via ReportLab and Matplotlib.
- A dark SOC React UI featuring live health monitoring, searchable flow triage, confusion matrix heatmaps, and history management.

---

## 8. System Architecture
*(See [SYSTEM_ARCHITECTURE.md](file:///c:/Users/kpate/OneDrive/Documents/AegisNet/docs/SYSTEM_ARCHITECTURE.md) for full Mermaid diagrams: Overall Architecture, DFD Level 0, DFD Level 1, Use Case, Activity, and ML Inference Workflow.)*

```mermaid
flowchart LR
    CSV["Uploaded Flow CSV"] --> Val["CSV Content & Schema Validation"]
    Val --> Prep["46-Feature Alignment & Cleaning"]
    Prep --> Bin["Level 1 Binary GBDT"]
    Bin --> Multi["Level 2 Multiclass Balanced RF"]
    Multi --> DB[("SQLite History DB")]
    Multi --> UI["React SOC Dashboard"]
    DB --> PDF["ReportLab PDF Report"]
```

---

## 9. Dataset Description
- **Source**: CIC-IDS2017 (8 raw CSVs, `2,830,743` raw flows, `78` numerical features + `Label`).
- **Deduplication**: `308,381` exact duplicate rows (`10.89%`) removed -> `2,522,362` unique flows.
- **Stratified Splits**: `2,017,889` training flows (80%) and `504,473` held-out test flows (20%).
- **Traffic Time-Series**: `2,587` 1-minute aggregated intervals (`2,060` train / `516` test after lag/rolling window engineering).

---

## 10. Data Preprocessing
- Whitespace header stripping and duplicate header resolution.
- Removal of `9` constant/duplicate columns and `23` collinear columns (`|r| >= 0.95`), retaining **46 features**.
- Replacement of `+Inf`/`-Inf` rates and `< 0` sentinel values (`Init_Win_bytes_forward`, `Init_Win_bytes_backward`, `min_seg_size_forward`, `Fwd Header Length`, `Flow Duration`) with `NaN`, imputed via column median / `0.0`.
- Unscaled `float64` matrix preserved for tree-based LightGBM models (`AegisRobustScaler` stored separately for linear baselines).

---

## 11. Machine Learning Methodology
- **Class Imbalance**: Algorithmic `class_weight='balanced'` in Level 2 LightGBM Random Forest instead of destructive undersampling or synthetic SMOTE over 2.5M rows.
- **Reproducible Evaluation**: `backend/scripts/evaluate_models.py` evaluates saved `.joblib` artifacts strictly on held-out test splits and writes `models/evaluation_report.json`.

---

## 12. Binary Classification
- **Deployed Model**: `binary_gradient_boosting.joblib` (`LGBMClassifier`, GBDT).
- **Held-Out Results (`504,473` test flows)**: Accuracy `99.89%`, Attack Precision `99.39%`, Attack Recall `99.96%`, Attack F1 `99.67%` (`TN=418,772`, `FP=525`, `FN=34`, `TP=85,142`).

---

## 13. Multiclass Classification
- **Deployed Model**: `multiclass_random_forest_balanced.joblib` (`LGBMClassifier`, RF, `class_weight='balanced'`).
- **Held-Out Results (`504,473` test flows, 15 classes)**: Overall Accuracy `99.87%`, Weighted Precision `99.88%`, Weighted Recall `99.87%`, Weighted F1 `99.87%`, Macro Recall `89.11%`.
- **Minority-Class Findings**: Rare classes (`Web Attack - Sql Injection` support 4, `Web Attack - XSS` support 130, `Web Attack - Brute Force` support 294, `Infiltration` support 7) exhibit lower recall (`50.00%`–`71.43%`) and are explicitly highlighted in the UI.

---

## 14. Traffic Prediction
- **Deployed Model**: `network_traffic_forecaster.joblib` (`RandomForestRegressor`).
- **Held-Out Results (`516` chronological test intervals)**: `MAE = 16.56 MB`, `RMSE = 56.72 MB`, `R² = 0.2124` (outperforming Naive Persistence Baseline `R² = -0.3441` and Gradient Boosting `R² = 0.1665`).
- **Scope**: Forecasts next 1-minute aggregate byte volume, not cyber attack occurrence.

---

## 15. Backend and Frontend Implementation
- **Backend**: Python Flask with Blueprints (`health`, `dashboard`, `prediction`, `traffic`, `history`), singleton `ModelService`, defensive security headers, structured logging, and ReportLab PDF generation.
- **Frontend**: React 18, React Router v6, Tailwind CSS, Recharts, Lucide React icons across 7 main sections (`Dashboard`, `Threat Detection`, `Traffic Prediction`, `Analytics`, `Model Performance`, `Analysis History`, `About`) plus `/history/:id`.

---

## 16. Database Design
- **Engine**: SQLite (`data/aegisnet_history.db`, WAL mode, parameterized `sqlite3` queries, `contextlib.closing` connection management).
- **Table**: `analysis_history` storing sanitized filenames, UTC timestamps, flow counts, threat percentage, dominant attack, model names, traffic forecast snapshot, and compact distribution/sample JSONs without storing full uploaded CSVs.

---

## 17. Results and Discussion
- End-to-end live CSV inference classifies DDoS, PortScan, and WebAttack captures consistently with held-out benchmarks while isolating SQLite persistence failures from inference availability.
- Highlighting `< 80%` recall classes prevents misleading reliance on overall accuracy alone.

---

## 18. Testing and Validation
*(See [TESTING_REPORT.md](file:///c:/Users/kpate/OneDrive/Documents/AegisNet/docs/TESTING_REPORT.md) and [test_aegisnet_backend.py](file:///c:/Users/kpate/OneDrive/Documents/AegisNet/tests/test_aegisnet_backend.py) for all 20 automated security, validation, DB, PDF, model integrity, and headless Chrome UI tests.)*

---

## 19. Limitations
- Offline CSV batch analysis rather than live NIC/PCAP streaming.
- Advisory monitoring only (no automated firewall/IPS blocking).
- Severe CIC-IDS2017 class imbalance and weekday 08:00–17:00 capture gaps affecting traffic forecasting `R²`.
- Local/demo unauthenticated API configuration (`CORS(origins="*")`).

---

## 20. Future Scope
- Live packet capture / streaming ingestion (e.g., Zeek, Suricata, or Kafka).
- Role-based authentication (JWT/OAuth2) and rate limiting.
- Real-time webhook/SIEM alerting and automated response playbooks.
- Deep sequence models (LSTM/Transformer) trained on continuous multi-week enterprise telemetry.

---

## 21. Conclusion
AegisNet demonstrates a complete, reproducible academic cybersecurity monitoring and traffic intelligence system bridging rigorous data preprocessing, transparent multi-level ML evaluation, hardened backend engineering, persistent audit history, and executive PDF reporting.

---

## 22. References
1. Sharafaldin, I., Lashkari, A. H., & Ghorbani, A. A. (2018). *Toward Generating a New Intrusion Detection Dataset and Intrusion Traffic Characterization*. ICISSP 2018 (CIC-IDS2017 Dataset, Canadian Institute for Cybersecurity, University of New Brunswick).
2. Ke, G., et al. (2017). *LightGBM: A Highly Efficient Gradient Boosting Decision Tree*. Advances in Neural Information Processing Systems (NeurIPS).
3. Pedregosa, F., et al. (2011). *Scikit-learn: Machine Learning in Python*. Journal of Machine Learning Research, 12, 2825–2830.
4. Flask Documentation — Pallets Projects (`https://flask.palletsprojects.com/`).
5. React & Recharts Documentation (`https://react.dev/`, `https://recharts.org/`).
6. ReportLab PDF Library Documentation (`https://docs.reportlab.com/`).

