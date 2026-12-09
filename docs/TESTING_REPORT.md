# AegisNet — Testing & Verification Report

This document summarizes the automated and end-to-end verification performed on the finalized AegisNet application.

---

## 1. Automated Unit & Integration Test Suite

Test file: [test_aegisnet_backend.py](file:///c:/Users/kpate/OneDrive/Documents/AegisNet/tests/test_aegisnet_backend.py)

Covers:
- `/api/health`, `/api/models`, `/api/models/evaluation` contract checks.
- CSV rejection rules: 0-byte empty CSV (`400`), binary content spoofed as `.csv` (`400`), `.exe` extension (`400`), missing features (`422`).
- CSV edge cases: whitespace-duplicate columns, extra columns, `NaN`, `"Infinity"`, `"-inf"`, invalid text strings, and path-traversal filename sanitization (`../../evil_path.csv`).
- SQLite history save, detail fetch, PDF generation (`application/pdf`), single-record deletion, and `404` on re-fetch.
- Graceful missing-file handling in `EvaluationService` and `400`/`404` validation on invalid IDs/sections.

---

## 2. Comprehensive 20-Point Security, CSV & Regression Verification

Executed against both the Flask test client (isolated temp DB & mocked failures) and the live running HTTP servers (`http://127.0.0.1:3000` -> `http://127.0.0.1:5000`):

| # | Test Case | Expected Outcome | Observed Result |
| :---: | :--- | :--- | :--- |
| 1 | Valid DDoS CSV slice | `200 OK`, DDoS flows classified & saved | **PASS** |
| 2 | Valid PortScan CSV slice | `200 OK`, flows classified & saved | **PASS** |
| 3 | Valid WebAttacks CSV slice | `200 OK`, Web Attack flows classified & saved | **PASS** |
| 4 | Empty CSV (0 bytes & 0 rows) | `400` (0-byte), `422` (0-row) | **PASS** |
| 5 | Malformed & spoofed binary CSV | `400` / `422`, no 500 crash | **PASS** |
| 6 | Missing required features | `422` naming missing features | **PASS** |
| 7 | Duplicate & unexpected extra columns | `200 OK`, exact 46 features aligned | **PASS** |
| 8 | Missing (`NaN`) values | `200 OK`, median/0 imputed cleanly | **PASS** |
| 9 | Infinite (`Infinity`, `-inf`) & bad text | `200 OK`, coerced/imputed safely | **PASS** |
| 10 | Unsupported file extension (`.exe`) | `400 Bad Request` | **PASS** |
| 11 | Oversized upload (`MAX_CONTENT_LENGTH`) | `413` JSON error | **PASS** |
| 12 | `GET /api/health` | `200 OK`, `models_loaded: true` | **PASS** |
| 13 | `GET /api/dashboard/summary` | `200 OK`, `1,000` demo flows | **PASS** |
| 14 | `GET /api/models` & `/evaluation` | `200 OK`, 46 features & benchmarks | **PASS** |
| 15 | `GET /api/history` search & filters | `200 OK`, paginated & filtered results | **PASS** |
| 16 | Invalid/missing history ID (`abc`, `-9`, `999999`) | `400` / `404` JSON | **PASS** |
| 17 | PDF report generation (`GET /api/history/:id/report`) | `200`, `application/pdf`, 4 pages, 3 charts | **PASS** |
| 18 | Invalid PDF requests (`999999`, `invalid`, bad POST) | `404` / `400` JSON | **PASS** |
| 19 | Simulated DB write failure during `/api/analyze` | `200 OK` ML inference preserved | **PASS** |
| 20 | Persistence across backend restart | Saved records remain in SQLite | **PASS** |

---

## 3. Model File & Frontend Regression Checks

- **Model File Integrity**: SHA256 hashes of all `12` `.joblib` files in `models/` matched identically before and after all tests.
- **Headless Chrome UI Verification**: Verified all 8 routes (`/`, `/threats`, `/traffic`, `/analytics`, `/models`, `/history`, `/history/1`, `/about`) rendered expected headings, live `API Online` status, and **0** browser console errors or warnings.

