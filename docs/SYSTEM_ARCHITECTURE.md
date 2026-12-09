# AegisNet — System Architecture & Diagrams

## 1. Architectural Overview

**AegisNet** is a modular, full-stack academic cybersecurity monitoring and traffic volume forecasting prototype built around a Python Flask REST backend and a React 18 Single-Page Application (SPA). Trained models (`joblib`) are loaded once into memory at application startup via the `ModelService` singleton, serving low-latency inference across uploaded CIC-IDS2017-compatible CSV files while persisting compact analysis summaries in a local SQLite database.

---

## 2. Overall System Architecture

```mermaid
flowchart TB
    User["Security Analyst / Evaluator (Browser)"]

    subgraph FE["Frontend Layer (React 18 + Tailwind CSS + Recharts)"]
        UI_Nav["Navbar & Health Indicator"]
        UI_Dash["Dashboard & Analytics Views"]
        UI_Upload["CSV Upload Modal"]
        UI_Eval["Model Performance & Confusion Matrices"]
        UI_Hist["Analysis History & Detail Views"]
    end

    subgraph Proxy["Node Dev Server / Vite Proxy (:3000)"]
        DevSrv["server.js (Static SPA + /api Reverse Proxy)"]
    end

    subgraph BE["Backend API Gateway (Flask :5000)"]
        BP_Health["GET /api/health"]
        BP_Dash["GET /api/dashboard/summary"]
        BP_Pred["POST /api/analyze & GET /api/models*"]
        BP_Traffic["GET/POST /api/traffic/predict"]
        BP_Hist["GET/DELETE /api/history* & PDF Report"]
    end

    subgraph Services["Backend Service Layer"]
        Val["validation.py (CSV & Content Checks)"]
        Prep["PreprocessingService (46-Feature Alignment)"]
        Analytics["AnalyticsService (2-Stage Inference)"]
        Traffic["TrafficService (16-Feature Lag/Rolling)"]
        Eval["EvaluationService (Saved Test Report)"]
        HistSvc["HistoryService (Parameterized SQLite)"]
        ReportSvc["ReportService (ReportLab + Matplotlib PDF)"]
        ModelSvc["ModelService Singleton"]
    end

    subgraph Storage["Models, Datasets & Persistence"]
        Models["models/*.joblib & preprocessing/*"]
        EvalJSON["models/evaluation_report.json"]
        Parquet["data/processed/* (Parquet Datasets)"]
        SQLiteDB["data/aegisnet_history.db (SQLite WAL)"]
    end

    User --> UI_Nav
    UI_Nav --> DevSrv
    UI_Dash --> DevSrv
    UI_Upload --> DevSrv
    UI_Eval --> DevSrv
    UI_Hist --> DevSrv

    DevSrv --> BP_Health
    DevSrv --> BP_Dash
    DevSrv --> BP_Pred
    DevSrv --> BP_Traffic
    DevSrv --> BP_Hist

    BP_Pred --> Val
    BP_Pred --> Analytics
    BP_Pred --> HistSvc
    BP_Pred --> Eval
    BP_Dash --> Analytics
    BP_Dash --> Traffic
    BP_Traffic --> Traffic
    BP_Hist --> HistSvc
    BP_Hist --> ReportSvc

    Analytics --> Prep
    Analytics --> ModelSvc
    Prep --> ModelSvc
    Traffic --> ModelSvc
    Eval --> EvalJSON
    ModelSvc --> Models
    Traffic --> Parquet
    Analytics --> Parquet
    HistSvc --> SQLiteDB
    ReportSvc --> HistSvc
```

---

## 3. Data Flow Diagram — Level 0 (Context Diagram)

```mermaid
flowchart LR
    Analyst["Security Analyst"]
    Admin["Evaluator / Researcher"]
    AegisNet(("AegisNet System"))
    ModelStore["Pre-Trained ML Artifacts & Held-Out Datasets"]
    HistoryDB[("SQLite History Database")]

    Analyst -- "Network Flow CSV & Filter Queries" --> AegisNet
    Admin -- "Evaluation & Health Inspection Requests" --> AegisNet
    ModelStore -- "Models, Encoders, Metadata & Parquet Telemetry" --> AegisNet
    AegisNet -- "Read / Write Summary Records" --> HistoryDB
    AegisNet -- "Threat Metrics, Forecasts & PDF Security Reports" --> Analyst
    AegisNet -- "Confusion Matrices, Per-Class Scores & Benchmarks" --> Admin
```

---

## 4. Data Flow Diagram — Level 1

```mermaid
flowchart TB
    User["User / Browser"]
    P1["1.0 CSV Validation & Parsing"]
    P2["2.0 Feature Alignment & Cleaning"]
    P3["3.0 Binary & Multiclass Inference"]
    P4["4.0 Time-Series Traffic Forecasting"]
    P5["5.0 History Persistence & Query"]
    P6["6.0 PDF Security Report Generator"]

    D1[("Trained Models & Encoders")]
    D2[("Traffic Time-Series Parquet")]
    D3[("SQLite analysis_history")]

    User -- "Uploaded .csv File" --> P1
    P1 -- "Validated DataFrame" --> P2
    P2 -- "46-Feature Unscaled Float64 Matrix" --> P3
    D1 -- "Binary GBDT & Multiclass RF" --> P3
    P3 -- "Flow Predictions & Attack Distribution" --> User
    P3 -- "Summary + Snapshot" --> P5
    P5 -- "INSERT / SELECT / DELETE" --> D3

    D2 -- "1-Min Aggregated Intervals" --> P4
    D1 -- "Random Forest Regressor" --> P4
    P4 -- "Next-Min Forecast (MB/min)" --> User
    P4 -- "Forecast Snapshot" --> P5

    User -- "GET /api/history/:id/report" --> P6
    D3 -- "Stored Analysis Record" --> P6
    D1 -- "Model Metadata & Benchmarks" --> P6
    P6 -- "Downloadable A4 PDF Report" --> User
```

---

## 5. Use Case Diagram

```mermaid
flowchart LR
    Analyst["Security Analyst"]
    Evaluator["Project Evaluator"]

    subgraph System["AegisNet Platform"]
        UC1(["Upload & Analyze Network Flow CSV"])
        UC2(["View Command Center KPIs & Charts"])
        UC3(["Search & Filter Threat Detections"])
        UC4(["Inspect 1-Minute Traffic Volume Forecast"])
        UC5(["Browse, Filter & Delete Analysis History"])
        UC6(["Download PDF Cybersecurity Report"])
        UC7(["Inspect Binary, Multiclass & Regression Evaluations"])
        UC8(["Verify Backend Health & Model Status"])
    end

    Analyst --- UC1
    Analyst --- UC2
    Analyst --- UC3
    Analyst --- UC4
    Analyst --- UC5
    Analyst --- UC6
    Evaluator --- UC7
    Evaluator --- UC8
    Evaluator --- UC5
    Evaluator --- UC6
```

---

## 6. Activity Diagram (CSV Upload to Report Workflow)

```mermaid
flowchart TD
    Start(["Start: User Selects CSV File"]) --> ClientCheck{"Valid .csv & <= 100 MB?"}
    ClientCheck -- "No" --> ShowClientErr["Display Client Validation Error"] --> End(["End"])
    ClientCheck -- "Yes" --> UploadPOST["POST /api/analyze"]
    UploadPOST --> ServerVal{"Passes Server Content, Size & Header Checks?"}
    ServerVal -- "No (400 / 413 / 422)" --> ReturnErr["Return Safe JSON Error"] --> ShowServerErr["Display Error Banner"] --> End
    ServerVal -- "Yes" --> Preprocess["Align 46 Features, Vectorized Sentinel/Inf/NaN Handling"]
    Preprocess --> Infer["Run Level 1 Binary GBDT -> Level 2 Multiclass RF"]
    Infer --> SaveDB["Save Summary Record to SQLite (Fault-Isolated)"]
    SaveDB --> UpdateUI["Update Dashboard, Threat Detection & Toast Notification"]
    UpdateUI --> DownloadChoice{"User Requests PDF Report?"}
    DownloadChoice -- "No" --> End
    DownloadChoice -- "Yes" --> GenPDF["GET /api/history/:id/report -> ReportLab + Matplotlib"]
    GenPDF --> StreamPDF["Stream A4 PDF Attachment to Browser"] --> End
```

---

## 7. ML Inference Workflow

```mermaid
flowchart LR
    RawCSV["Uploaded CSV (79+ Raw Columns)"] --> StripDedup["Strip Column Whitespace & Deduplicate Headers"]
    StripDedup --> Select46["Select Exact 46 Retained Features in Training Order"]
    Select46 --> Numeric["Coerce Numeric Float64"]
    Numeric --> Sentinels["Convert Negative Sentinels (< 0) to NaN"]
    Sentinels --> InfImpute["Replace +Inf / -Inf with NaN -> Median / 0 Imputation"]
    InfImpute --> Matrix["Unscaled Float64 Matrix (N x 46)"]

    Matrix --> L1["Level 1: Binary LightGBM GBDT"]
    L1 --> L1Out["BENIGN / ATTACK + Probability Confidence"]
    L1Out -- "ATTACK Mask Rows Only" --> L2["Level 2: Multiclass Balanced LightGBM RF"]
    L2 --> L2Out["14 Attack Categories via label_encoder.joblib"]
    L1Out -- "BENIGN Rows" --> FinalBenign["Label = BENIGN"]
    L2Out --> Agg["Aggregate Counts, Threat %, Risk Tier & Sample Top 20"]
    FinalBenign --> Agg
```

