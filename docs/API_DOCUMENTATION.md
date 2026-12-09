# AegisNet — REST API Documentation

Base URL (Flask Backend): `http://127.0.0.1:5000` (Proxied by frontend at `http://127.0.0.1:3000/api/*`).

All `/api/*` responses include defensive headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Cache-Control: no-store`).

---

## 1. Health & System Status

### `GET /api/health`
Returns backend availability, loaded model status, and retained feature count.
- **200 OK**:
```json
{
  "status": "ok",
  "application": "AegisNet",
  "models_loaded": true,
  "feature_count": 46,
  "binary_model": "Gradient Boosting (LGBM GBDT)",
  "multiclass_model": "Random Forest (LGBM RF)",
  "traffic_forecaster": "Random Forest Regressor"
}
```

---

## 2. Dashboard & CSV Threat Analysis

### `GET /api/dashboard/summary`
Returns combined demo cybersecurity analysis (`test.parquet` first 1,000 rows), traffic forecast snapshot, and model overview strings.
- **200 OK**: `{ application, status, models_loaded, cybersecurity: { is_demo, summary, attack_distribution, recent_detections }, traffic: { ... }, models: { ... } }`
- **500 Internal Server Error**: Safe JSON error without stack traces.

### `POST /api/analyze`
Accepts `multipart/form-data` with field `file` (`.csv`, max 100 MB, max 500,000 rows). Runs validation, 46-feature preprocessing, Level 1 Binary + Level 2 Multiclass inference, and persists the completed summary to SQLite (`analysis_history`).
- **200 OK**:
```json
{
  "is_demo": false,
  "analysis_id": 1,
  "summary": {
    "total_flows": 300,
    "benign_flows": 50,
    "attack_flows": 250,
    "attack_percentage": 83.33,
    "most_common_attack": "DDoS",
    "risk_level": "Critical",
    "risk_color": "red"
  },
  "attack_distribution": [
    { "label": "DDoS", "count": 250, "percentage": 83.33 },
    { "label": "BENIGN", "count": 50, "percentage": 16.67 }
  ],
  "recent_detections": [ ... ]
}
```
- **400 Bad Request**: Empty file, invalid extension, binary spoofed content, malformed CSV, or encoding failure.
- **413 Payload Too Large**: Exceeds `MAX_CONTENT_LENGTH` (100 MB).
- **422 Unprocessable Entity**: 0 data rows, missing required features, or zero valid numeric values.

---

## 3. Network Traffic Volume Forecasting

### `GET | POST /api/traffic/predict`
Predicts the next 1-minute aggregate network traffic volume (`MB/min`) from `data/processed/traffic/network_traffic_timeseries.parquet` and returns the last 50 1-minute intervals + `metadata`.
- **200 OK**: `{ current_timestamp, next_timestamp, current_traffic_bytes, current_traffic_mb, predicted_traffic_bytes, predicted_traffic_mb, percentage_change, display_change, trend, history, metadata }`
- **404 Not Found**: Time-series parquet dataset unavailable.

---

## 4. Model Metadata & Held-Out Evaluation

### `GET /api/models`
Returns deployed model names, summary metrics, 46 `feature_names`, `classification_metadata` (`model_metadata.json`), and `traffic_metadata` (`traffic_prediction_metadata.json`).

### `GET /api/models/evaluation`
Returns the saved held-out evaluation report from `models/evaluation_report.json` (`available`, `generated_at`, `binary`, `multiclass`, `traffic`), including 2×2 and 15×15 confusion matrices, per-class metrics, and 516-interval regression actual vs. predicted series. If `evaluation_report.json` is missing, gracefully returns `available: false` with partial metadata fallback.

### `GET /api/models/evaluation/<section>`
Returns a single evaluation section (`binary`, `multiclass`, or `traffic`).
- **400 Bad Request**: Invalid `<section>` name.

---

## 5. Analysis History & PDF Security Reports

### `GET /api/history`
Returns paginated analysis history records from SQLite (`analysis_history`) plus aggregate counters and available attack categories.
- **Query Parameters**:
  - `page` (positive int, default `1`)
  - `per_page` (int `1..100`, default `10`)
  - `search` (filename substring filter)
  - `attack_category` (exact category match in `most_common_attack` or `attack_distribution_json`)
  - `start_date`, `end_date` (`YYYY-MM-DD`)
  - `sort_by` (`date_desc`, `date_asc`, `threat_desc`, `flows_desc`)
- **400 Bad Request**: Invalid pagination, date format, date range (`start_date > end_date`), or `sort_by`.

### `GET /api/history/<id>`
Returns full stored details (`attack_distribution`, `recent_detections`, `traffic_forecast_details`, `model_info`) for one analysis ID without re-running ML inference.
- **400 Bad Request**: Non-integer or `<= 0` ID.
- **404 Not Found**: Record not found.

### `DELETE /api/history/<id>`
Deletes one analysis record from `analysis_history` (does not affect model files or datasets).
- **200 OK**: `{ "status": "deleted", "id": 1 }`
- **400 / 404**: Invalid or missing ID.

### `DELETE /api/history?confirm=true`
Clears all rows from `analysis_history` only when explicit `confirm=true` is supplied (`400` otherwise).

### `GET /api/history/<id>/report`
Generates and streams a downloadable A4 PDF security report (`application/pdf`) for stored analysis `<id>` using ReportLab and Matplotlib.
- **Headers**: `Content-Disposition: attachment; filename=AegisNet_Security_Report_ID<id>_<stem>_<date>.pdf`
- **400 / 404**: Invalid or missing ID.

### `POST /api/report/generate`
Generates a PDF report from an unsaved JSON analysis payload (`{ filename, summary, attack_distribution, recent_detections, traffic }`) without creating duplicate SQLite history rows.
- **400 Bad Request**: Missing or invalid `summary` object.

