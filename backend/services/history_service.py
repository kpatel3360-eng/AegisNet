from contextlib import closing
import json
import logging
import math
import os
import re
import sqlite3
from datetime import datetime, timezone
from werkzeug.utils import secure_filename
from backend.config import Config

logger = logging.getLogger("aegisnet.history")


class HistoryService:
    """SQLite-backed persistence service for CSV cyber attack analysis history."""

    SORT_MAP = {
        "date_desc": "analysis_date DESC, id DESC",
        "date_asc": "analysis_date ASC, id ASC",
        "threat_desc": "threat_percentage DESC, id DESC",
        "flows_desc": "total_flows DESC, id DESC",
    }

    def __init__(self, db_path: str | None = None):
        self.db_path = db_path or Config.HISTORY_DB_PATH
        db_dir = os.path.dirname(self.db_path)
        if db_dir:
            os.makedirs(db_dir, exist_ok=True)
        self._init_db()

    def _get_connection(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, timeout=15)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA foreign_keys=ON;")
        conn.execute("PRAGMA busy_timeout=5000;")
        return conn

    def _init_db(self) -> None:
        with closing(self._get_connection()) as conn:
            try:
                conn.execute(
                    """
                    CREATE TABLE IF NOT EXISTS analysis_history (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        filename TEXT NOT NULL,
                        analysis_date TEXT NOT NULL,
                        total_flows INTEGER NOT NULL CHECK(total_flows >= 0),
                        benign_flows INTEGER NOT NULL CHECK(benign_flows >= 0),
                        attack_flows INTEGER NOT NULL CHECK(attack_flows >= 0),
                        threat_percentage REAL NOT NULL CHECK(threat_percentage >= 0.0 AND threat_percentage <= 100.0),
                        most_common_attack TEXT NOT NULL,
                        binary_model_name TEXT NOT NULL,
                        multiclass_model_name TEXT NOT NULL,
                        traffic_forecast REAL,
                        analysis_status TEXT NOT NULL DEFAULT 'completed',
                        risk_level TEXT,
                        attack_distribution_json TEXT,
                        recent_detections_json TEXT,
                        traffic_forecast_json TEXT,
                        model_info_json TEXT
                    )
                    """
                )
                conn.execute(
                    "CREATE INDEX IF NOT EXISTS idx_analysis_history_date ON analysis_history (analysis_date DESC)"
                )
                conn.commit()
            except Exception:
                conn.rollback()
                raise

    @staticmethod
    def sanitize_filename(raw_filename: str) -> str:
        """Extract and sanitize only the basename; never store paths."""
        base = os.path.basename(str(raw_filename or "").replace("\\", "/"))
        cleaned = secure_filename(base)
        if not cleaned:
            cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", base)[:120] or "uploaded.csv"
        return cleaned[:200]

    @staticmethod
    def _safe_json_loads(raw_text: str | None, fallback):
        if not raw_text:
            return fallback
        try:
            return json.loads(raw_text)
        except Exception:
            return fallback

    def save_analysis(
        self,
        filename: str,
        analysis_result: dict,
        binary_model_name: str,
        multiclass_model_name: str,
        traffic_forecast_data: dict | None = None,
        model_info_snapshot: dict | None = None,
    ) -> int:
        summary = analysis_result.get("summary") or {}
        total_flows = int(summary.get("total_flows", 0))
        benign_flows = int(summary.get("benign_flows", 0))
        attack_flows = int(summary.get("attack_flows", 0))
        threat_pct = float(summary.get("attack_percentage", 0.0))
        threat_pct = max(0.0, min(100.0, threat_pct))

        most_common_attack = str(summary.get("most_common_attack") or "BENIGN")
        risk_level = str(summary.get("risk_level") or "Low")

        attack_distribution = analysis_result.get("attack_distribution") or []
        recent_detections = (analysis_result.get("recent_detections") or [])[:20]

        traffic_forecast_val = None
        traffic_snapshot = None
        if isinstance(traffic_forecast_data, dict):
            pred_mb = traffic_forecast_data.get("predicted_traffic_mb")
            if isinstance(pred_mb, (int, float)) and math.isfinite(pred_mb):
                traffic_forecast_val = float(pred_mb)
            traffic_snapshot = {
                "current_traffic_mb": traffic_forecast_data.get("current_traffic_mb"),
                "predicted_traffic_mb": traffic_forecast_data.get("predicted_traffic_mb"),
                "display_change": traffic_forecast_data.get("display_change"),
                "trend": traffic_forecast_data.get("trend"),
                "current_timestamp": traffic_forecast_data.get("current_timestamp"),
                "next_timestamp": traffic_forecast_data.get("next_timestamp"),
            }

        safe_name = self.sanitize_filename(filename)
        analysis_date = datetime.now(timezone.utc).isoformat()

        with closing(self._get_connection()) as conn:
            try:
                cursor = conn.execute(
                    """
                    INSERT INTO analysis_history (
                        filename,
                        analysis_date,
                        total_flows,
                        benign_flows,
                        attack_flows,
                        threat_percentage,
                        most_common_attack,
                        binary_model_name,
                        multiclass_model_name,
                        traffic_forecast,
                        analysis_status,
                        risk_level,
                        attack_distribution_json,
                        recent_detections_json,
                        traffic_forecast_json,
                        model_info_json
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        safe_name,
                        analysis_date,
                        total_flows,
                        benign_flows,
                        attack_flows,
                        round(threat_pct, 4),
                        most_common_attack,
                        str(binary_model_name),
                        str(multiclass_model_name),
                        traffic_forecast_val,
                        "completed",
                        risk_level,
                        json.dumps(attack_distribution),
                        json.dumps(recent_detections),
                        json.dumps(traffic_snapshot) if traffic_snapshot else None,
                        json.dumps(model_info_snapshot) if model_info_snapshot else None,
                    ),
                )
                conn.commit()
                return int(cursor.lastrowid)
            except Exception:
                conn.rollback()
                raise

    def _row_to_summary(self, row: sqlite3.Row) -> dict:
        return {
            "id": int(row["id"]),
            "filename": row["filename"],
            "analysis_date": row["analysis_date"],
            "total_flows": int(row["total_flows"]),
            "benign_flows": int(row["benign_flows"]),
            "attack_flows": int(row["attack_flows"]),
            "threat_percentage": float(row["threat_percentage"]),
            "most_common_attack": row["most_common_attack"],
            "binary_model_name": row["binary_model_name"],
            "multiclass_model_name": row["multiclass_model_name"],
            "traffic_forecast": row["traffic_forecast"],
            "analysis_status": row["analysis_status"],
            "risk_level": row["risk_level"],
        }

    def list_history(
        self,
        page: int = 1,
        per_page: int = 10,
        search: str = "",
        attack_category: str = "",
        start_date: str = "",
        end_date: str = "",
        sort_by: str = "date_desc",
    ) -> dict:
        where_clauses = []
        params: list = []

        if search:
            escaped = search.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
            where_clauses.append("filename LIKE ? ESCAPE '\\'")
            params.append(f"%{escaped}%")

        if attack_category:
            where_clauses.append(
                "(most_common_attack = ? OR EXISTS ("
                "SELECT 1 FROM json_each(COALESCE(attack_distribution_json, '[]')) "
                "WHERE json_extract(value, '$.label') = ?"
                "))"
            )
            params.extend([attack_category, attack_category])

        if start_date:
            where_clauses.append("substr(analysis_date, 1, 10) >= ?")
            params.append(start_date)

        if end_date:
            where_clauses.append("substr(analysis_date, 1, 10) <= ?")
            params.append(end_date)

        where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""
        order_sql = self.SORT_MAP.get(sort_by, self.SORT_MAP["date_desc"])
        offset = (page - 1) * per_page

        with closing(self._get_connection()) as conn:
            count_row = conn.execute(
                f"SELECT COUNT(*) AS cnt FROM analysis_history {where_sql}",
                params,
            ).fetchone()
            total_items = int(count_row["cnt"]) if count_row else 0
            total_pages = max(1, math.ceil(total_items / per_page)) if total_items > 0 else 1

            rows = conn.execute(
                f"""
                SELECT
                    id, filename, analysis_date, total_flows, benign_flows, attack_flows,
                    threat_percentage, most_common_attack, binary_model_name,
                    multiclass_model_name, traffic_forecast, analysis_status, risk_level
                FROM analysis_history
                {where_sql}
                ORDER BY {order_sql}
                LIMIT ? OFFSET ?
                """,
                [*params, per_page, offset],
            ).fetchall()

            agg_row = conn.execute(
                """
                SELECT
                    COUNT(*) AS total_analyses,
                    COALESCE(SUM(total_flows), 0) AS total_flows_analyzed,
                    COALESCE(SUM(attack_flows), 0) AS total_attacks_detected
                FROM analysis_history
                """
            ).fetchone()

            cat_rows = conn.execute(
                """
                SELECT DISTINCT json_extract(j.value, '$.label') AS label
                FROM analysis_history, json_each(COALESCE(attack_distribution_json, '[]')) AS j
                WHERE json_extract(j.value, '$.label') IS NOT NULL
                ORDER BY label ASC
                """
            ).fetchall()

        available_categories = [r["label"] for r in cat_rows if r["label"]]

        return {
            "items": [self._row_to_summary(r) for r in rows],
            "pagination": {
                "page": page,
                "per_page": per_page,
                "total_items": total_items,
                "total_pages": total_pages,
            },
            "aggregates": {
                "total_analyses": int(agg_row["total_analyses"]) if agg_row else 0,
                "total_flows_analyzed": int(agg_row["total_flows_analyzed"]) if agg_row else 0,
                "total_attacks_detected": int(agg_row["total_attacks_detected"]) if agg_row else 0,
            },
            "available_categories": available_categories,
        }

    def get_analysis_by_id(self, analysis_id: int) -> dict | None:
        with closing(self._get_connection()) as conn:
            row = conn.execute(
                "SELECT * FROM analysis_history WHERE id = ?",
                (analysis_id,),
            ).fetchone()

        if not row:
            return None

        item = self._row_to_summary(row)
        item["attack_distribution"] = self._safe_json_loads(row["attack_distribution_json"], [])
        item["recent_detections"] = self._safe_json_loads(row["recent_detections_json"], [])
        item["traffic_forecast_details"] = self._safe_json_loads(row["traffic_forecast_json"], None)
        item["model_info"] = self._safe_json_loads(row["model_info_json"], None)
        return item

    def delete_analysis(self, analysis_id: int) -> bool:
        with closing(self._get_connection()) as conn:
            try:
                cursor = conn.execute(
                    "DELETE FROM analysis_history WHERE id = ?",
                    (analysis_id,),
                )
                conn.commit()
                return cursor.rowcount > 0
            except Exception:
                conn.rollback()
                raise

    def delete_all_analyses(self) -> int:
        with closing(self._get_connection()) as conn:
            try:
                cursor = conn.execute("DELETE FROM analysis_history")
                conn.commit()
                return int(cursor.rowcount)
            except Exception:
                conn.rollback()
                raise

