import json
import os
from backend.config import Config
from backend.services.model_service import ModelService


class EvaluationService:
    """Loads saved held-out model evaluation results with graceful missing-file handling."""

    def __init__(self):
        self.model_service = ModelService()
        self.report_path = Config.EVALUATION_REPORT_PATH

    def _build_missing_fallback(self, reason: str) -> dict:
        """Return safe partial metadata without fabricating missing evaluation metrics."""
        class_meta = self.model_service.classification_metadata or {}
        traffic_meta = self.model_service.traffic_metadata or {}
        binary_saved = (class_meta.get("binary_models") or {}).get("Gradient Boosting", {}).get("metrics", {})
        rf_name = traffic_meta.get("model_name", "Random Forest")
        traffic_saved = (traffic_meta.get("evaluation_metrics") or {}).get(rf_name, {})

        return {
            "available": False,
            "status": "missing",
            "message": reason,
            "source_file": os.path.basename(self.report_path),
            "binary": {
                "model_name": "Gradient Boosting Classifier (LightGBM GBDT)",
                "model_type": type(self.model_service.binary_model).__name__ if self.model_service.is_loaded else None,
                "model_file": os.path.basename(Config.BINARY_MODEL_PATH),
                "task": "Binary Classification",
                "training_dataset": f"CIC-IDS2017 Train Split ({class_meta.get('training_rows', 'Unknown')})",
                "evaluation_dataset": f"CIC-IDS2017 Held-Out Test Split ({class_meta.get('test_rows', 'Unknown')})",
                "feature_count": len(self.model_service.feature_names),
                "supported_classes": (
                    [str(c) for c in self.model_service.binary_label_encoder.classes_]
                    if self.model_service.is_loaded
                    else ["ATTACK", "BENIGN"]
                ),
                "accuracy": binary_saved.get("accuracy"),
                "precision": binary_saved.get("precision"),
                "recall": binary_saved.get("attack_recall"),
                "f1_score": binary_saved.get("attack_f1"),
                "confusion_matrix": None,
                "comparison_models": class_meta.get("binary_models", {}),
            },
            "multiclass": {
                "model_name": "Random Forest Classifier (LightGBM RF)",
                "model_type": type(self.model_service.multiclass_model).__name__ if self.model_service.is_loaded else None,
                "model_file": os.path.basename(Config.MULTICLASS_MODEL_PATH),
                "task": "Multiclass Classification",
                "training_dataset": f"CIC-IDS2017 Train Split ({class_meta.get('training_rows', 'Unknown')})",
                "evaluation_dataset": f"CIC-IDS2017 Held-Out Test Split ({class_meta.get('test_rows', 'Unknown')})",
                "feature_count": len(self.model_service.feature_names),
                "supported_classes": (
                    [str(c) for c in self.model_service.label_encoder.classes_]
                    if self.model_service.is_loaded
                    else []
                ),
                "accuracy": None,
                "weighted_precision": None,
                "weighted_recall": None,
                "weighted_f1": None,
                "per_class": [],
                "confusion_matrix": None,
                "comparison_models": class_meta.get("multiclass_models", {}),
            },
            "traffic": {
                "model_name": rf_name,
                "model_type": type(self.model_service.forecaster_model).__name__ if self.model_service.is_loaded else None,
                "model_file": os.path.basename(Config.FORECASTER_MODEL_PATH),
                "task": "Time-Series Regression (Next 1-Min Volume)",
                "training_dataset": f"CIC-IDS2017 1-Min Train Split ({traffic_meta.get('train_observations', 'Unknown')})",
                "evaluation_dataset": f"CIC-IDS2017 1-Min Held-Out Test Split ({traffic_meta.get('test_observations', 'Unknown')})",
                "feature_count": traffic_meta.get("feature_count"),
                "mae_bytes": traffic_saved.get("MAE"),
                "rmse_bytes": traffic_saved.get("RMSE"),
                "mae_mb": round(traffic_saved["MAE"] / 1e6, 4) if traffic_saved.get("MAE") is not None else None,
                "rmse_mb": round(traffic_saved["RMSE"] / 1e6, 4) if traffic_saved.get("RMSE") is not None else None,
                "r2_score": traffic_saved.get("R2"),
                "actual_vs_predicted": [],
                "comparison_models": traffic_meta.get("evaluation_metrics", {}),
            },
        }

    def get_evaluation_report(self) -> dict:
        if not os.path.exists(self.report_path):
            return self._build_missing_fallback(
                "Saved evaluation report (models/evaluation_report.json) not found. "
                "Run backend/scripts/evaluate_models.py to generate full held-out metrics."
            )

        try:
            with open(self.report_path, "r", encoding="utf-8") as f:
                data = json.load(f)

            return {
                "available": True,
                "status": "ok",
                "source_file": os.path.basename(self.report_path),
                "generated_at": data.get("generated_at"),
                "source_note": data.get("source_note"),
                "binary": data.get("binary"),
                "multiclass": data.get("multiclass"),
                "traffic": data.get("traffic"),
            }
        except Exception as exc:
            return self._build_missing_fallback(
                f"Failed to read evaluation report ({os.path.basename(self.report_path)}): {str(exc)}"
            )

    def get_section(self, section: str) -> dict:
        report = self.get_evaluation_report()
        return {
            "available": report.get("available", False),
            "status": report.get("status", "error"),
            "message": report.get("message"),
            "source_file": report.get("source_file"),
            "generated_at": report.get("generated_at"),
            "data": report.get(section),
        }

