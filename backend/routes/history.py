import logging
import re
from datetime import datetime, timezone
from flask import Blueprint, jsonify, make_response, request, send_file
from backend.services.history_service import HistoryService
from backend.services.model_service import ModelService
from backend.services.report_service import ReportService

logger = logging.getLogger("aegisnet.history_routes")
history_bp = Blueprint('history', __name__)

DATE_RE = re.compile(r'^\d{4}-\d{2}-\d{2}$')
VALID_SORTS = {'date_desc', 'date_asc', 'threat_desc', 'flows_desc'}


def _parse_positive_int(raw_val: str):
    if raw_val is None or not str(raw_val).strip().isdigit():
        return None
    val = int(str(raw_val).strip())
    return val if val >= 1 else None


@history_bp.route('/api/history', methods=['GET'])
def get_analysis_history():
    try:
        page_raw = request.args.get('page', '1')
        per_page_raw = request.args.get('per_page', '10')

        page = _parse_positive_int(page_raw)
        if page is None:
            return jsonify({"error": "Invalid 'page' parameter. Must be a positive integer."}), 400

        per_page = _parse_positive_int(per_page_raw)
        if per_page is None or per_page > 100:
            return jsonify({"error": "Invalid 'per_page' parameter. Must be an integer between 1 and 100."}), 400

        search = (request.args.get('search') or '').strip()[:120]
        attack_category = (request.args.get('attack_category') or '').strip()[:100]
        start_date = (request.args.get('start_date') or '').strip()
        end_date = (request.args.get('end_date') or '').strip()
        sort_by = (request.args.get('sort_by') or 'date_desc').strip()

        if start_date and not DATE_RE.match(start_date):
            return jsonify({"error": "Invalid 'start_date' format. Expected YYYY-MM-DD."}), 400
        if end_date and not DATE_RE.match(end_date):
            return jsonify({"error": "Invalid 'end_date' format. Expected YYYY-MM-DD."}), 400
        if start_date and end_date and start_date > end_date:
            return jsonify({"error": "'start_date' cannot be after 'end_date'."}), 400
        if sort_by not in VALID_SORTS:
            return jsonify({"error": f"Invalid 'sort_by' parameter. Allowed: {sorted(VALID_SORTS)}"}), 400

        service = HistoryService()
        result = service.list_history(
            page=page,
            per_page=per_page,
            search=search,
            attack_category=attack_category,
            start_date=start_date,
            end_date=end_date,
            sort_by=sort_by,
        )
        return jsonify(result), 200
    except Exception:
        logger.exception("Failed to retrieve analysis history")
        return jsonify({"error": "Failed to retrieve analysis history."}), 500


@history_bp.route('/api/history/<analysis_id>', methods=['GET'])
def get_analysis_detail(analysis_id):
    parsed_id = _parse_positive_int(analysis_id)
    if parsed_id is None:
        return jsonify({"error": "Invalid analysis ID. Expected a positive integer."}), 400

    try:
        service = HistoryService()
        record = service.get_analysis_by_id(parsed_id)
        if record is None:
            return jsonify({"error": f"Analysis record #{parsed_id} not found."}), 404
        return jsonify(record), 200
    except Exception:
        logger.exception("Failed to retrieve analysis detail for ID %s", parsed_id)
        return jsonify({"error": "Failed to retrieve analysis details."}), 500


@history_bp.route('/api/history/<analysis_id>', methods=['DELETE'])
def delete_analysis_record(analysis_id):
    parsed_id = _parse_positive_int(analysis_id)
    if parsed_id is None:
        return jsonify({"error": "Invalid analysis ID. Expected a positive integer."}), 400

    try:
        service = HistoryService()
        deleted = service.delete_analysis(parsed_id)
        if not deleted:
            return jsonify({"error": f"Analysis record #{parsed_id} not found."}), 404
        return jsonify({"status": "deleted", "id": parsed_id}), 200
    except Exception:
        logger.exception("Failed to delete analysis ID %s", parsed_id)
        return jsonify({"error": "Failed to delete analysis record."}), 500


@history_bp.route('/api/history', methods=['DELETE'])
def delete_all_history_records():
    confirm = (request.args.get('confirm') or '').lower()
    if confirm != 'true':
        return jsonify({
            "error": "Bulk deletion requires explicit confirmation (?confirm=true)."
        }), 400

    try:
        service = HistoryService()
        deleted_count = service.delete_all_analyses()
        return jsonify({"status": "cleared", "deleted_count": deleted_count}), 200
    except Exception:
        logger.exception("Failed to clear analysis history")
        return jsonify({"error": "Failed to clear analysis history."}), 500


@history_bp.route('/api/history/<analysis_id>/report', methods=['GET'])
def download_history_report(analysis_id):
    parsed_id = _parse_positive_int(analysis_id)
    if parsed_id is None:
        return jsonify({"error": "Invalid analysis ID. Expected a positive integer."}), 400

    try:
        history_service = HistoryService()
        record = history_service.get_analysis_by_id(parsed_id)
        if record is None:
            return jsonify({"error": f"Analysis record #{parsed_id} not found."}), 404

        report_service = ReportService()
        pdf_buffer = report_service.generate_report_pdf(record)
        download_name = report_service.build_download_filename(record)

        response = make_response(
            send_file(
                pdf_buffer,
                mimetype='application/pdf',
                as_attachment=True,
                download_name=download_name,
            )
        )
        response.headers['Access-Control-Expose-Headers'] = 'Content-Disposition'
        return response
    except Exception:
        logger.exception("Failed to generate PDF report for analysis ID %s", parsed_id)
        return jsonify({"error": "Failed to generate PDF security report."}), 500


@history_bp.route('/api/report/generate', methods=['POST'])
def generate_unsaved_report():
    """Generate a PDF report from an in-memory analysis payload without duplicating history."""
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict) or not isinstance(payload.get('summary'), dict):
        return jsonify({"error": "Invalid report payload. Expected analysis summary object."}), 400

    try:
        summary = payload['summary']
        total_flows = max(0, int(summary.get("total_flows", 0)))
        benign_flows = max(0, int(summary.get("benign_flows", 0)))
        attack_flows = max(0, int(summary.get("attack_flows", 0)))
        threat_pct = max(0.0, min(100.0, float(summary.get("attack_percentage", 0.0))))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid numeric values in report summary."}), 400

    try:
        model_status = ModelService().get_models_status()
        traffic_payload = payload.get('traffic') if isinstance(payload.get('traffic'), dict) else None
        raw_dist = payload.get("attack_distribution")
        raw_det = payload.get("recent_detections")

        record = {
            "id": "Unsaved",
            "filename": HistoryService.sanitize_filename(payload.get("filename") or "uploaded_analysis.csv"),
            "analysis_date": payload.get("analyzed_at") or datetime.now(timezone.utc).isoformat(),
            "total_flows": total_flows,
            "benign_flows": benign_flows,
            "attack_flows": attack_flows,
            "threat_percentage": threat_pct,
            "most_common_attack": str(summary.get("most_common_attack") or "BENIGN")[:100],
            "risk_level": str(summary.get("risk_level") or "Low")[:30],
            "analysis_status": "completed",
            "binary_model_name": model_status.get("binary_model", "Gradient Boosting (LGBM GBDT)"),
            "multiclass_model_name": model_status.get("multiclass_model", "Random Forest (LGBM RF)"),
            "traffic_forecast": (traffic_payload or {}).get("predicted_traffic_mb"),
            "traffic_forecast_details": traffic_payload,
            "model_info": {
                "binary_model": model_status.get("binary_model"),
                "multiclass_model": model_status.get("multiclass_model"),
                "traffic_forecaster": model_status.get("traffic_forecaster"),
                "feature_count": model_status.get("feature_count"),
            },
            "attack_distribution": raw_dist[:50] if isinstance(raw_dist, list) else [],
            "recent_detections": raw_det[:50] if isinstance(raw_det, list) else [],
        }

        report_service = ReportService()
        pdf_buffer = report_service.generate_report_pdf(record)
        download_name = report_service.build_download_filename(record)

        response = make_response(
            send_file(
                pdf_buffer,
                mimetype='application/pdf',
                as_attachment=True,
                download_name=download_name,
            )
        )
        response.headers['Access-Control-Expose-Headers'] = 'Content-Disposition'
        return response
    except Exception:
        logger.exception("Failed to generate unsaved PDF security report")
        return jsonify({"error": "Failed to generate PDF security report."}), 500

