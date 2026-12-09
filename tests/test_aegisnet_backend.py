"""
Automated Backend Integration & Security Test Suite for AegisNet.

Run with:
    .venv\\Scripts\\python.exe -m unittest tests/test_aegisnet_backend.py -v
"""

import io
import os
import sys
import tempfile
import unittest
from unittest import mock

import numpy as np
import pandas as pd

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from backend.app import create_app
from backend.services.evaluation_service import EvaluationService
from backend.services.model_service import ModelService


class AegisNetBackendTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.model_service = ModelService()
        cls.feature_names = cls.model_service.feature_names

    def _make_valid_df(self, rows: int = 5) -> pd.DataFrame:
        rng = np.random.default_rng(42)
        data = rng.uniform(0.0, 1000.0, size=(rows, len(self.feature_names)))
        return pd.DataFrame(data, columns=self.feature_names)

    def test_01_health_and_models_endpoints(self):
        client = self.app.test_client()
        health = client.get("/api/health")
        self.assertEqual(health.status_code, 200)
        self.assertTrue(health.get_json()["models_loaded"])

        models = client.get("/api/models")
        self.assertEqual(models.status_code, 200)
        self.assertEqual(models.get_json()["feature_count"], 46)

        eval_resp = client.get("/api/models/evaluation")
        self.assertEqual(eval_resp.status_code, 200)
        self.assertIn("binary", eval_resp.get_json())

    def test_02_csv_validation_rejects_empty_spoofed_and_missing(self):
        client = self.app.test_client()

        r_empty = client.post(
            "/api/analyze",
            data={"file": (io.BytesIO(b""), "empty.csv")},
            content_type="multipart/form-data",
        )
        self.assertEqual(r_empty.status_code, 400)

        r_spoof = client.post(
            "/api/analyze",
            data={"file": (io.BytesIO(b"%PDF-1.7\x00binary"), "spoof.csv")},
            content_type="multipart/form-data",
        )
        self.assertEqual(r_spoof.status_code, 400)

        r_ext = client.post(
            "/api/analyze",
            data={"file": (io.BytesIO(b"a,b\n1,2\n"), "bad.exe")},
            content_type="multipart/form-data",
        )
        self.assertEqual(r_ext.status_code, 400)

        r_missing = client.post(
            "/api/analyze",
            data={"file": (io.BytesIO(b"col1,col2\n1,2\n"), "missing.csv")},
            content_type="multipart/form-data",
        )
        self.assertEqual(r_missing.status_code, 422)

    def test_03_csv_handles_duplicates_nan_inf_and_persists_history(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            tmp_db = os.path.join(tmpdir, "unit_hist.db")
            with mock.patch("backend.config.Config.HISTORY_DB_PATH", tmp_db):
                client = self.app.test_client()
                df = self._make_valid_df(rows=6).astype(object)
                df[" " + self.feature_names[0] + " "] = df[self.feature_names[0]]
                df["Extra_Column"] = "ignored"
                df.iloc[0, 0] = np.nan
                df.iloc[1, 9] = "Infinity"
                df.iloc[2, 10] = "-inf"
                df.iloc[3, 1] = "invalid_text"

                resp = client.post(
                    "/api/analyze",
                    data={"file": (io.BytesIO(df.to_csv(index=False).encode()), "../../evil_path.csv")},
                    content_type="multipart/form-data",
                )
                self.assertEqual(resp.status_code, 200)
                payload = resp.get_json()
                self.assertEqual(payload["summary"]["total_flows"], 6)
                self.assertIn("analysis_id", payload)
                saved_id = payload["analysis_id"]

                detail = client.get(f"/api/history/{saved_id}")
                self.assertEqual(detail.status_code, 200)
                self.assertNotIn("..", detail.get_json()["filename"])

                pdf = client.get(f"/api/history/{saved_id}/report")
                self.assertEqual(pdf.status_code, 200)
                self.assertEqual(pdf.mimetype, "application/pdf")

                deleted = client.delete(f"/api/history/{saved_id}")
                self.assertEqual(deleted.status_code, 200)
                self.assertEqual(client.get(f"/api/history/{saved_id}").status_code, 404)

    def test_04_history_and_evaluation_error_handling(self):
        client = self.app.test_client()
        self.assertEqual(client.get("/api/history/abc").status_code, 400)
        self.assertEqual(client.get("/api/history/-1").status_code, 400)
        self.assertEqual(client.get("/api/history/999999").status_code, 404)
        self.assertEqual(client.get("/api/history/invalid/report").status_code, 400)
        self.assertEqual(client.get("/api/models/evaluation/unknown").status_code, 400)

        svc = EvaluationService()
        svc.report_path = os.path.join(PROJECT_ROOT, "models", "missing_report_check.json")
        res = svc.get_evaluation_report()
        self.assertFalse(res["available"])
        self.assertEqual(res["status"], "missing")


if __name__ == "__main__":
    unittest.main()

