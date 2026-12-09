# AegisNet — Machine Learning Methodology & Evaluation

## 1. End-to-End ML Pipeline

AegisNet separates **cyber attack detection** (two-stage supervised classification on individual network flows) from **bandwidth forecasting** (supervised regression on 1-minute aggregated traffic volume).

---

## 2. Data Cleaning & Preprocessing Consistency

Both offline training (`notebooks/02_Data_Preprocessing.ipynb`) and online inference ([preprocessing_service.py](file:///c:/Users/kpate/OneDrive/Documents/AegisNet/backend/services/preprocessing_service.py)) apply identical feature semantics:

1. Strip leading/trailing whitespace from CSV column headers and resolve duplicate column names using first occurrence.
2. Select the exact 46 retained numerical features in training order (ignoring extra columns such as `Label`).
3. Coerce entries safely to `float64`.
4. Replace negative sentinel values (`< 0`) in `Init_Win_bytes_forward`, `Init_Win_bytes_backward`, `min_seg_size_forward`, `Fwd Header Length`, and `Flow Duration` with `NaN`.
5. Replace `+Inf` and `-Inf` (e.g., division-by-zero rates) with `NaN`, then impute column medians (falling back to `0.0`).
6. Pass **unscaled raw feature values** directly to tree-based LightGBM classifiers (matching model training in `notebooks/03_Model_Training.ipynb`).

---

## 3. Classification Architecture

### A. Level 1 — Binary Intrusion Detection (`BENIGN` vs `ATTACK`)
- **Model**: `LGBMClassifier` (`boosting_type='gbdt'`, `models/binary_gradient_boosting.joblib`)
- **Baselines Evaluated** (`models/model_metadata.json`, 504,473 held-out test flows):

| Model | Accuracy | Precision (ATTACK) | Recall (ATTACK) | F1-Score (ATTACK) |
| :--- | :---: | :---: | :---: | :---: |
| Logistic Regression (SGD) | 82.00% | 48.09% | 83.23% | 60.96% |
| Random Forest (LGBM RF) | 99.41% | 97.88% | 98.64% | 98.26% |
| **Gradient Boosting (Deployed)** | **99.89%** | **99.39%** | **99.96%** | **99.67%** |

- **Deployed Binary Confusion Matrix** (`test.parquet`, 504,473 flows):
  - `TN (BENIGN -> BENIGN)` = **418,772** | `FP (BENIGN -> ATTACK)` = **525**
  - `FN (ATTACK -> BENIGN)` = **34** | `TP (ATTACK -> ATTACK)` = **85,142**

### B. Level 2 — Multiclass Attack Classification (15 Classes)
- **Model**: `LGBMClassifier` (`boosting_type='rf'`, `class_weight='balanced'`, `models/multiclass_random_forest_balanced.joblib`)
- **Imbalance Strategy**: Algorithmic `class_weight='balanced'` was chosen over destructive undersampling or synthetic SMOTE over 2.5M rows.
- **Held-Out Evaluation** (`backend/scripts/evaluate_models.py` on `test.parquet`, 504,473 flows):
  - **Overall Accuracy**: `99.87%` (`0.998676`)
  - **Weighted Precision**: `99.88%` | **Weighted Recall**: `99.87%` | **Weighted F1-Score**: `99.87%`
  - **Macro Precision**: `92.25%` | **Macro Recall**: `89.11%` | **Macro F1-Score**: `89.75%`
- **Known Minority-Class Weaknesses (`Recall < 80%`)**:
  - `Web Attack - Sql Injection`: Recall `50.00%` (Support: 4)
  - `Web Attack - XSS`: Recall `54.62%` (Support: 130)
  - `Web Attack - Brute Force`: Recall `66.33%` (Support: 294)
  - `Infiltration`: Recall `71.43%` (Support: 7)

### C. Cascade Execution During Live CSV Analysis
In [analytics_service.py](file:///c:/Users/kpate/OneDrive/Documents/AegisNet/backend/services/analytics_service.py), Level 1 Binary GBDT first classifies all rows. Only rows predicted as `ATTACK` are forwarded to Level 2 Multiclass RF for specific attack family tagging, reducing latency while preserving `BENIGN` predictions.

---

## 4. Network Traffic Volume Forecasting

- **Model**: `RandomForestRegressor` (`models/network_traffic_forecaster.joblib`)
- **Task**: Time-series regression predicting next 1-minute `Total_Bytes` (`Total_Bytes.shift(-1)`).
- **Important Distinction**: Traffic forecasting predicts **bandwidth volume (MB/min)** — it does **not** predict cyber attack probability.
- **Held-Out Evaluation** (516 latest chronological 1-minute intervals):

| Model | MAE (MB) | RMSE (MB) | R² Score |
| :--- | :---: | :---: | :---: |
| Naive Persistence Baseline | 15.74 MB | 74.09 MB | -0.3441 |
| Gradient Boosting Regressor | 18.58 MB | 58.35 MB | 0.1665 |
| **Random Forest Regressor (Deployed)** | **16.56 MB** | **56.72 MB** | **0.2124** |

---

## 5. Reproducible Evaluation Script

Run [evaluate_models.py](file:///c:/Users/kpate/OneDrive/Documents/AegisNet/backend/scripts/evaluate_models.py) at any time to recompute all held-out metrics, confusion matrices, per-class tables, and regression errors into `models/evaluation_report.json` without retraining models:

```bash
.venv\Scripts\python.exe backend\scripts\evaluate_models.py
```

