import io
import logging
import pandas as pd
from flask import Blueprint, request, jsonify
from backend.config import Config
from backend.services.model_service import ModelService
from backend.services.analytics_service import AnalyticsService
from backend.services.evaluation_service import EvaluationService
from backend.services.history_service import HistoryService
from backend.services.traffic_service import TrafficService
from backend.utils.validation import validate_csv_file

logger = logging.getLogger("aegisnet.prediction")
prediction_bp = Blueprint('prediction', __name__)


def _read_uploaded_csv(raw_bytes: bytes) -> pd.DataFrame:
    """Safely parse uploaded CSV bytes, falling back from UTF-8-SIG to CP1252."""
    last_decode_err = None
    for encoding in ('utf-8-sig', 'cp1252'):
        try:
            return pd.read_csv(
                io.BytesIO(raw_bytes),
                encoding=encoding,
                low_memory=False,
            )
        except UnicodeDecodeError as ude:
            last_decode_err = ude
            continue

    raise ValueError("Unable to decode CSV file. Expected UTF-8 or Windows-1252 text encoding.") from last_decode_err


@prediction_bp.route('/api/analyze', methods=['POST'])
def analyze_traffic_csv():
    if 'file' not in request.files:
        return jsonify({"error": "No file part in the request."}), 400

    file = request.files['file']
    is_valid, err_msg = validate_csv_file(file, max_bytes=Config.MAX_CONTENT_LENGTH)
    if not is_valid:
        return jsonify({"error": err_msg}), 400

    try:
        raw_bytes = file.read()
        if not raw_bytes or len(raw_bytes) == 0:
            return jsonify({"error": "Uploaded CSV file is empty."}), 400
        if len(raw_bytes) > Config.MAX_CONTENT_LENGTH:
            limit_mb = Config.MAX_CONTENT_LENGTH // (1024 * 1024)
            return jsonify({"error": f"File size exceeds {limit_mb} MB limit."}), 413

        df = _read_uploaded_csv(raw_bytes)
        del raw_bytes  # Release raw byte buffer early

        analytics_service = AnalyticsService()
        results = analytics_service.analyze_dataframe(df, is_demo=False)

        # Persist completed analysis summary safely without affecting ML response
        try:
            model_service = ModelService()
            model_status = model_service.get_models_status()
            try:
                traffic_snapshot = TrafficService().get_traffic_forecast()
            except Exception:
                traffic_snapshot = None

            model_info_snapshot = {
                "binary_model": model_status.get("binary_model"),
                "multiclass_model": model_status.get("multiclass_model"),
                "traffic_forecaster": model_status.get("traffic_forecaster"),
                "feature_count": model_status.get("feature_count"),
            }
            history_service = HistoryService()
            analysis_id = history_service.save_analysis(
                filename=file.filename,
                analysis_result=results,
                binary_model_name=model_status.get("binary_model", "Gradient Boosting (LGBM GBDT)"),
                multiclass_model_name=model_status.get("multiclass_model", "Random Forest (LGBM RF)"),
                traffic_forecast_data=traffic_snapshot,
                model_info_snapshot=model_info_snapshot,
            )
            results["analysis_id"] = analysis_id
        except Exception:
            logger.exception("Failed to save analysis history record (ML inference response preserved)")

        return jsonify(results), 200

    except pd.errors.EmptyDataError:
        return jsonify({"error": "Uploaded CSV file is empty or contains no header columns."}), 400
    except pd.errors.ParserError:
        return jsonify({"error": "Malformed CSV structure. Unable to parse rows cleanly."}), 400
    except UnicodeDecodeError:
        return jsonify({"error": "Unable to decode CSV file encoding."}), 400
    except ValueError as ve:
        return jsonify({"error": str(ve)}), 422
    except Exception:
        logger.exception("Unexpected error during CSV analysis")
        return jsonify({"error": "Failed to analyze CSV file due to an internal processing error."}), 500


@prediction_bp.route('/api/models', methods=['GET'])
def get_model_info():
    model_service = ModelService()
    return jsonify({
        "status": "ok",
        "binary_model": {
            "name": "Gradient Boosting Classifier (LightGBM GBDT)",
            "accuracy": 0.9989,
            "attack_recall": 0.9996,
            "attack_f1": 0.9967
        },
        "multiclass_model": {
            "name": "Random Forest Classifier (LightGBM RF)",
            "accuracy": 0.9882,
            "macro_recall": 0.9154,
            "macro_f1": 0.6566,
            "classes_count": 15
        },
        "forecasting_model": {
            "name": "Random Forest Regressor (LightGBM RF)",
            "r2_score": 0.2124,
            "aggregation_interval": "1 minute"
        },
        "feature_count": len(model_service.feature_names),
        "feature_names": model_service.feature_names,
        "classification_metadata": model_service.classification_metadata,
        "traffic_metadata": model_service.traffic_metadata
    }), 200


@prediction_bp.route('/api/models/evaluation', methods=['GET'])
def get_models_evaluation():
    try:
        eval_service = EvaluationService()
        report = eval_service.get_evaluation_report()
        return jsonify(report), 200
    except Exception:
        logger.exception("Failed to load model evaluation report")
        return jsonify({"error": "Failed to load model evaluation report."}), 500


@prediction_bp.route('/api/models/evaluation/<section>', methods=['GET'])
def get_model_evaluation_section(section):
    if section not in {'binary', 'multiclass', 'traffic'}:
        return jsonify({"error": "Unknown evaluation section. Expected binary, multiclass, or traffic."}), 400
    try:
        eval_service = EvaluationService()
        result = eval_service.get_section(section)
        return jsonify(result), 200
    except Exception:
        logger.exception("Failed to load evaluation section '%s'", section)
        return jsonify({"error": "Failed to load requested model evaluation section."}), 500
