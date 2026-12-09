"""
Enterprise PDF Security Analysis Report Generator for AegisNet.

Generates A4 multi-page PDF reports from saved SQLite analysis_history records
(or unsaved in-memory analysis payloads without duplicating DB rows) using
ReportLab and Matplotlib. Does NOT re-run classification inference.
"""

import io
import os
import re
from datetime import datetime, timezone

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas
from reportlab.platypus import (
    Image,
    KeepTogether,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from backend.services.evaluation_service import EvaluationService
from backend.services.model_service import ModelService
from backend.services.traffic_service import TrafficService

# Brand & Enterprise Palette
NAVY_DARK = colors.HexColor("#07101f")
NAVY_MID = colors.HexColor("#0f1c33")
NAVY_BORDER = colors.HexColor("#1e3a5f")
BLUE_ACCENT = colors.HexColor("#0284c7")
CYAN_ACCENT = colors.HexColor("#0891b2")
TEAL_ACCENT = colors.HexColor("#0d9488")
SLATE_900 = colors.HexColor("#0f172a")
SLATE_700 = colors.HexColor("#334155")
SLATE_500 = colors.HexColor("#64748b")
SLATE_200 = colors.HexColor("#e2e8f0")
SLATE_100 = colors.HexColor("#f1f5f9")
SLATE_50 = colors.HexColor("#f8fafc")
EMERALD = colors.HexColor("#059669")
AMBER = colors.HexColor("#d97706")
ROSE = colors.HexColor("#e11d48")


class NumberedReportCanvas(canvas.Canvas):
    """Two-pass canvas adding cover graphics on page 1 and headers/footers on pages 2..N."""

    def __init__(self, *args, report_meta=None, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []
        self.report_meta = report_meta or {}

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_page_chrome(num_pages)
            super().showPage()
        super().save()

    def draw_page_chrome(self, total_pages: int):
        page_num = self._pageNumber
        width, height = A4

        if page_num == 1:
            self._draw_cover_backdrop(width, height)
            return

        # Top header bar on content pages
        self.saveState()
        self.setFillColor(NAVY_DARK)
        self.rect(0, height - 16 * mm, width, 16 * mm, stroke=0, fill=1)
        self.setStrokeColor(BLUE_ACCENT)
        self.setLineWidth(1.2)
        self.line(0, height - 16 * mm, width, height - 16 * mm)

        self.setFillColor(colors.white)
        self.setFont("Helvetica-Bold", 8.5)
        self.drawString(18 * mm, height - 10.5 * mm, "AEGISNET SOC  |  NETWORK SECURITY ANALYSIS REPORT")

        analysis_id = self.report_meta.get("analysis_id", "Session")
        self.setFillColor(colors.HexColor("#93c5fd"))
        self.setFont("Helvetica", 8)
        self.drawRightString(width - 18 * mm, height - 10.5 * mm, f"Record ID: #{analysis_id}")

        # Bottom footer on content pages
        self.setStrokeColor(SLATE_200)
        self.setLineWidth(0.6)
        self.line(18 * mm, 14 * mm, width - 18 * mm, 14 * mm)

        self.setFillColor(SLATE_500)
        self.setFont("Helvetica", 7.5)
        dataset_name = self.report_meta.get("filename", "Unknown Dataset")
        self.drawString(18 * mm, 9 * mm, f"Dataset: {dataset_name[:55]}  |  Model-Generated Assessment")
        self.drawRightString(width - 18 * mm, 9 * mm, f"Page {page_num} of {total_pages}")
        self.restoreState()

    def _draw_cover_backdrop(self, width: float, height: float):
        self.saveState()
        # Full dark navy cover background
        self.setFillColor(NAVY_DARK)
        self.rect(0, 0, width, height, stroke=0, fill=1)

        # Subtle top accent bar and geometric left stripe
        self.setFillColor(BLUE_ACCENT)
        self.rect(0, height - 5 * mm, width, 5 * mm, stroke=0, fill=1)
        self.setFillColor(NAVY_MID)
        self.rect(0, 0, 14 * mm, height - 5 * mm, stroke=0, fill=1)
        self.setStrokeColor(CYAN_ACCENT)
        self.setLineWidth(1.5)
        self.line(14 * mm, 0, 14 * mm, height - 5 * mm)

        # Vector AegisNet Shield Emblem on cover top-left
        cx = 34 * mm
        cy = height - 38 * mm
        self.setFillColor(colors.HexColor("#0c2444"))
        self.setStrokeColor(colors.HexColor("#38bdf8"))
        self.setLineWidth(1.8)
        p = self.beginPath()
        p.moveTo(cx, cy + 12 * mm)
        p.lineTo(cx + 10 * mm, cy + 8 * mm)
        p.lineTo(cx + 9 * mm, cy - 3 * mm)
        p.lineTo(cx, cy - 11 * mm)
        p.lineTo(cx - 9 * mm, cy - 3 * mm)
        p.lineTo(cx - 10 * mm, cy + 8 * mm)
        p.close()
        self.drawPath(p, stroke=1, fill=1)

        # Inner check/radar chevron inside shield
        self.setStrokeColor(colors.HexColor("#22d3ee"))
        self.setLineWidth(2.0)
        self.line(cx - 4 * mm, cy, cx - 1 * mm, cy - 3.5 * mm)
        self.line(cx - 1 * mm, cy - 3.5 * mm, cx + 5 * mm, cy + 3.5 * mm)

        # Bottom cover footer line
        self.setStrokeColor(NAVY_BORDER)
        self.setLineWidth(0.8)
        self.line(24 * mm, 22 * mm, width - 20 * mm, 22 * mm)
        self.setFillColor(colors.HexColor("#94a3b8"))
        self.setFont("Helvetica", 8)
        self.drawString(
            24 * mm,
            15 * mm,
            "AEGISNET ENTERPRISE CYBERSECURITY MONITORING  |  CONFIDENTIAL SECURITY REPORT",
        )
        self.drawRightString(width - 20 * mm, 15 * mm, "Page 1")
        self.restoreState()


class ReportService:
    """Builds professionally formatted A4 PDF reports for AegisNet CSV analyses."""

    def __init__(self):
        self.model_service = ModelService()
        self.evaluation_service = EvaluationService()

    @staticmethod
    def build_download_filename(record: dict) -> str:
        analysis_id = record.get("id", "Session")
        raw_name = str(record.get("filename") or "network_traffic.csv")
        stem = os.path.splitext(os.path.basename(raw_name))[0]
        safe_stem = re.sub(r"[^A-Za-z0-9_-]+", "_", stem).strip("_")[:48] or "dataset"
        date_str = str(record.get("analysis_date") or "")[:10]
        if not re.match(r"^\d{4}-\d{2}-\d{2}$", date_str):
            date_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        return f"AegisNet_Security_Report_ID{analysis_id}_{safe_stem}_{date_str}.pdf"

    @staticmethod
    def _format_timestamp(iso_ts: str | None) -> str:
        if not iso_ts:
            return "Not available"
        try:
            dt = datetime.fromisoformat(str(iso_ts).replace("Z", "+00:00"))
            return dt.strftime("%Y-%m-%d %H:%M:%S UTC")
        except Exception:
            return str(iso_ts)

    @staticmethod
    def _escape_xml(text) -> str:
        s = str(text if text is not None else "")
        return (
            s.replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
        )

    def _styles(self):
        base = getSampleStyleSheet()
        return {
            "cover_brand": ParagraphStyle(
                "CoverBrand",
                parent=base["Normal"],
                fontName="Helvetica-Bold",
                fontSize=16,
                leading=20,
                textColor=colors.HexColor("#38bdf8"),
            ),
            "cover_subbrand": ParagraphStyle(
                "CoverSubBrand",
                parent=base["Normal"],
                fontName="Helvetica",
                fontSize=9.5,
                leading=13,
                textColor=colors.HexColor("#cbd5e1"),
            ),
            "cover_title": ParagraphStyle(
                "CoverTitle",
                parent=base["Title"],
                fontName="Helvetica-Bold",
                fontSize=24,
                leading=30,
                alignment=TA_LEFT,
                textColor=colors.white,
            ),
            "cover_desc": ParagraphStyle(
                "CoverDesc",
                parent=base["Normal"],
                fontName="Helvetica",
                fontSize=11,
                leading=16,
                textColor=colors.HexColor("#cbd5e1"),
            ),
            "h1": ParagraphStyle(
                "SectionH1",
                parent=base["Heading1"],
                fontName="Helvetica-Bold",
                fontSize=13,
                leading=17,
                textColor=NAVY_MID,
                spaceBefore=8,
                spaceAfter=6,
            ),
            "h2": ParagraphStyle(
                "SectionH2",
                parent=base["Heading2"],
                fontName="Helvetica-Bold",
                fontSize=10.5,
                leading=14,
                textColor=BLUE_ACCENT,
                spaceBefore=6,
                spaceAfter=4,
            ),
            "body": ParagraphStyle(
                "BodyText",
                parent=base["Normal"],
                fontName="Helvetica",
                fontSize=9.2,
                leading=13.5,
                textColor=SLATE_900,
            ),
            "muted": ParagraphStyle(
                "MutedText",
                parent=base["Normal"],
                fontName="Helvetica",
                fontSize=8.2,
                leading=11.5,
                textColor=SLATE_500,
            ),
            "notice": ParagraphStyle(
                "NoticeText",
                parent=base["Normal"],
                fontName="Helvetica",
                fontSize=8.6,
                leading=12.5,
                textColor=NAVY_MID,
            ),
            "th": ParagraphStyle(
                "TableHeader",
                parent=base["Normal"],
                fontName="Helvetica-Bold",
                fontSize=8.2,
                leading=10.5,
                textColor=colors.white,
            ),
            "td": ParagraphStyle(
                "TableCell",
                parent=base["Normal"],
                fontName="Helvetica",
                fontSize=8.2,
                leading=11,
                textColor=SLATE_900,
            ),
        }

    def _section_heading(self, title: str, styles: dict) -> Table:
        tbl = Table([[Paragraph(self._escape_xml(title), styles["h1"])]], colWidths=[174 * mm])
        tbl.setStyle(
            TableStyle(
                [
                    ("LEFTPADDING", (0, 0), (-1, -1), 0),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                    ("TOPPADDING", (0, 0), (-1, -1), 2),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                    ("LINEBELOW", (0, 0), (-1, -1), 1.2, BLUE_ACCENT),
                ]
            )
        )
        return tbl

    def _render_benign_vs_attack_chart(self, benign: int, attack: int) -> io.BytesIO:
        fig, ax = plt.subplots(figsize=(4.4, 2.7), dpi=200)
        try:
            fig.patch.set_facecolor("#ffffff")
            ax.set_facecolor("#ffffff")

            labels = ["Benign Flows", "Attack Flows"]
            values = [max(0, benign), max(0, attack)]
            bar_colors = ["#10b981", "#e11d48"]

            bars = ax.bar(labels, values, color=bar_colors, width=0.52, edgecolor="none")
            ax.set_title("Benign vs. Attack Flow Split", fontsize=10, fontweight="bold", color="#0f172a", pad=10)
            ax.set_ylabel("Flow Count", fontsize=8.5, color="#334155")
            ax.tick_params(axis="both", labelsize=8, colors="#334155")
            ax.spines["top"].set_visible(False)
            ax.spines["right"].set_visible(False)
            ax.spines["left"].set_color("#cbd5e1")
            ax.spines["bottom"].set_color("#cbd5e1")
            ax.grid(axis="y", linestyle="--", alpha=0.35, color="#94a3b8")

            max_val = max(values) if values else 1
            ax.set_ylim(0, max(1, max_val * 1.18))
            for bar, val in zip(bars, values):
                ax.text(
                    bar.get_x() + bar.get_width() / 2,
                    bar.get_height() + max_val * 0.03,
                    f"{val:,}",
                    ha="center",
                    va="bottom",
                    fontsize=8,
                    fontweight="bold",
                    color="#0f172a",
                )

            fig.tight_layout()
            buf = io.BytesIO()
            fig.savefig(buf, format="png", dpi=200)
            buf.seek(0)
            return buf
        finally:
            plt.close(fig)

    def _render_attack_categories_chart(self, attack_dist: list) -> io.BytesIO | None:
        malicious = [d for d in attack_dist if d.get("label") != "BENIGN"]
        if not malicious:
            return None

        top_items = malicious[:10][::-1]
        labels = [str(item.get("label", ""))[:26] for item in top_items]
        counts = [int(item.get("count", 0)) for item in top_items]

        fig, ax = plt.subplots(figsize=(5.4, max(2.4, 0.34 * len(labels) + 1.0)), dpi=200)
        try:
            fig.patch.set_facecolor("#ffffff")
            ax.set_facecolor("#ffffff")

            bars = ax.barh(labels, counts, color="#0284c7", height=0.58)
            ax.set_title("Detected Attack Categories", fontsize=10, fontweight="bold", color="#0f172a", pad=10)
            ax.set_xlabel("Flow Count", fontsize=8.5, color="#334155")
            ax.tick_params(axis="both", labelsize=8, colors="#334155")
            ax.spines["top"].set_visible(False)
            ax.spines["right"].set_visible(False)
            ax.spines["left"].set_color("#cbd5e1")
            ax.spines["bottom"].set_color("#cbd5e1")
            ax.grid(axis="x", linestyle="--", alpha=0.35, color="#94a3b8")

            max_val = max(counts) if counts else 1
            ax.set_xlim(0, max(1, max_val * 1.22))
            for bar, val in zip(bars, counts):
                ax.text(
                    bar.get_width() + max_val * 0.02,
                    bar.get_y() + bar.get_height() / 2,
                    f"{val:,}",
                    va="center",
                    ha="left",
                    fontsize=7.8,
                    fontweight="bold",
                    color="#0f172a",
                )

            fig.tight_layout()
            buf = io.BytesIO()
            fig.savefig(buf, format="png", dpi=200)
            buf.seek(0)
            return buf
        finally:
            plt.close(fig)

    def _render_traffic_history_chart(self, history: list, forecast_details: dict | None) -> io.BytesIO | None:
        if not history:
            return None

        recent = history[-30:]
        x_labels = [str(pt.get("timestamp", "")).split(" ")[-1][:5] for pt in recent]
        y_vals = [float(pt.get("total_mb", 0.0)) for pt in recent]

        fig, ax = plt.subplots(figsize=(6.8, 2.5), dpi=200)
        try:
            fig.patch.set_facecolor("#ffffff")
            ax.set_facecolor("#ffffff")

            x_idx = list(range(len(x_labels)))
            ax.plot(x_idx, y_vals, color="#0d9488", linewidth=1.8, label="Historical Volume (MB/min)")
            ax.fill_between(x_idx, y_vals, color="#0d9488", alpha=0.12)

            pred_mb = (forecast_details or {}).get("predicted_traffic_mb")
            next_ts = (forecast_details or {}).get("next_timestamp")
            if isinstance(pred_mb, (int, float)) and len(x_idx) > 0:
                next_lbl = str(next_ts).split(" ")[-1][:5] if next_ts else "Next"
                ax.plot(
                    [x_idx[-1], x_idx[-1] + 1],
                    [y_vals[-1], float(pred_mb)],
                    color="#0284c7",
                    linestyle="--",
                    linewidth=1.8,
                    marker="o",
                    markersize=4.5,
                    label=f"Next-Min Forecast ({pred_mb} MB/min)",
                )
                x_labels.append(f"{next_lbl}*")
                x_idx.append(x_idx[-1] + 1)

            step = max(1, len(x_idx) // 7)
            ax.set_xticks(x_idx[::step])
            ax.set_xticklabels([x_labels[i] for i in x_idx[::step]], fontsize=7.5, color="#475569")
            ax.tick_params(axis="y", labelsize=8, colors="#334155")
            ax.set_ylabel("Volume (MB/min)", fontsize=8.5, color="#334155")
            ax.set_title("1-Minute Aggregate Network Traffic Trend & Forecast", fontsize=10, fontweight="bold", color="#0f172a", pad=8)
            ax.spines["top"].set_visible(False)
            ax.spines["right"].set_visible(False)
            ax.spines["left"].set_color("#cbd5e1")
            ax.spines["bottom"].set_color("#cbd5e1")
            ax.grid(axis="y", linestyle="--", alpha=0.35, color="#94a3b8")
            ax.legend(fontsize=7.8, loc="upper left", frameon=True, facecolor="#ffffff", edgecolor="#e2e8f0")

            fig.tight_layout()
            buf = io.BytesIO()
            fig.savefig(buf, format="png", dpi=200)
            buf.seek(0)
            return buf
        finally:
            plt.close(fig)

    def generate_report_pdf(self, record: dict) -> io.BytesIO:
        """Build complete A4 PDF document for a saved or in-memory analysis record."""
        styles = self._styles()
        buffer = io.BytesIO()

        analysis_id = record.get("id", "Session")
        filename = str(record.get("filename") or "uploaded_network_flows.csv")
        analysis_date_fmt = self._format_timestamp(record.get("analysis_date"))

        total_flows = int(record.get("total_flows") or 0)
        benign_flows = int(record.get("benign_flows") or 0)
        attack_flows = int(record.get("attack_flows") or 0)
        threat_pct = float(record.get("threat_percentage") or 0.0)
        most_common_attack = str(record.get("most_common_attack") or "BENIGN")
        risk_level = str(record.get("risk_level") or ("Low" if attack_flows == 0 else "Medium"))
        status = str(record.get("analysis_status") or "completed").upper()

        attack_dist = record.get("attack_distribution") or []
        recent_detections = record.get("recent_detections") or []
        forecast_details = record.get("traffic_forecast_details")
        traffic_forecast_val = record.get("traffic_forecast")
        model_info = record.get("model_info") or {}

        # Read-only reference data from loaded models & evaluation report
        feature_names = list(self.model_service.feature_names or [])
        supported_categories = (
            [str(c) for c in self.model_service.label_encoder.classes_]
            if self.model_service.is_loaded and getattr(self.model_service, "label_encoder", None) is not None
            else []
        )
        eval_report = self.evaluation_service.get_evaluation_report()

        # Optional baseline historical series (read-only parquet, no ML re-execution)
        traffic_history = []
        try:
            tf = TrafficService().get_traffic_forecast()
            traffic_history = tf.get("history", [])
            if forecast_details is None and tf:
                forecast_details = {
                    "current_traffic_mb": tf.get("current_traffic_mb"),
                    "predicted_traffic_mb": tf.get("predicted_traffic_mb"),
                    "display_change": tf.get("display_change"),
                    "trend": tf.get("trend"),
                    "current_timestamp": tf.get("current_timestamp"),
                    "next_timestamp": tf.get("next_timestamp"),
                }
        except Exception:
            traffic_history = []

        doc = SimpleDocTemplate(
            buffer,
            pagesize=A4,
            leftMargin=18 * mm,
            rightMargin=18 * mm,
            topMargin=22 * mm,
            bottomMargin=20 * mm,
            title=f"AegisNet Cybersecurity Report - {filename}",
            author="AegisNet AI Security Platform",
        )

        story = []

        # ==========================================================
        # SECTION A: COVER PAGE
        # ==========================================================
        story.append(Spacer(1, 2 * mm))
        cover_brand_tbl = Table(
            [
                [
                    "",
                    [
                        Paragraph("AEGISNET", styles["cover_brand"]),
                        Paragraph(
                            "AI-Based Cyber Attack Monitoring &amp; Network Traffic Prediction",
                            styles["cover_subbrand"],
                        ),
                    ],
                ]
            ],
            colWidths=[26 * mm, 148 * mm],
        )
        cover_brand_tbl.setStyle(
            TableStyle(
                [
                    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                    ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ]
            )
        )
        story.append(cover_brand_tbl)
        story.append(Spacer(1, 30 * mm))

        story.append(
            Paragraph(
                "Cybersecurity Network Traffic<br/>Analysis Report",
                styles["cover_title"],
            )
        )
        story.append(Spacer(1, 6 * mm))
        story.append(
            Paragraph(
                "Automated two-stage machine learning threat detection, category classification, "
                "and aggregate network traffic volume forecasting assessment.",
                styles["cover_desc"],
            )
        )
        story.append(Spacer(1, 22 * mm))

        cover_meta_rows = [
            [
                Paragraph("<b>ANALYSIS METADATA</b>", ParagraphStyle("CMH", fontName="Helvetica-Bold", fontSize=8.5, textColor=colors.HexColor("#38bdf8"))),
                "",
            ],
            [
                Paragraph("Dataset Filename", ParagraphStyle("CML", fontName="Helvetica", fontSize=9, textColor=colors.HexColor("#94a3b8"))),
                Paragraph(self._escape_xml(filename), ParagraphStyle("CMV", fontName="Helvetica-Bold", fontSize=9.5, textColor=colors.white)),
            ],
            [
                Paragraph("Analysis ID", ParagraphStyle("CML", fontName="Helvetica", fontSize=9, textColor=colors.HexColor("#94a3b8"))),
                Paragraph(f"#{self._escape_xml(analysis_id)}", ParagraphStyle("CMV", fontName="Helvetica-Bold", fontSize=9.5, textColor=colors.HexColor("#38bdf8"))),
            ],
            [
                Paragraph("Analysis Date &amp; Time", ParagraphStyle("CML", fontName="Helvetica", fontSize=9, textColor=colors.HexColor("#94a3b8"))),
                Paragraph(self._escape_xml(analysis_date_fmt), ParagraphStyle("CMV", fontName="Helvetica", fontSize=9.5, textColor=colors.white)),
            ],
            [
                Paragraph("Evaluated Network Flows", ParagraphStyle("CML", fontName="Helvetica", fontSize=9, textColor=colors.HexColor("#94a3b8"))),
                Paragraph(f"{total_flows:,} flows", ParagraphStyle("CMV", fontName="Helvetica", fontSize=9.5, textColor=colors.white)),
            ],
            [
                Paragraph("Detected Threat Rate", ParagraphStyle("CML", fontName="Helvetica", fontSize=9, textColor=colors.HexColor("#94a3b8"))),
                Paragraph(
                    f"{threat_pct:.2f}% ({attack_flows:,} attack flows · {self._escape_xml(risk_level)} Risk)",
                    ParagraphStyle("CMV", fontName="Helvetica-Bold", fontSize=9.5, textColor=colors.HexColor("#fda4af") if attack_flows > 0 else colors.HexColor("#6ee7b7")),
                ),
            ],
            [
                Paragraph("Analysis Status", ParagraphStyle("CML", fontName="Helvetica", fontSize=9, textColor=colors.HexColor("#94a3b8"))),
                Paragraph(self._escape_xml(status), ParagraphStyle("CMV", fontName="Helvetica-Bold", fontSize=9.5, textColor=colors.HexColor("#6ee7b7"))),
            ],
        ]
        cover_meta_tbl = Table(cover_meta_rows, colWidths=[52 * mm, 118 * mm])
        cover_meta_tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, -1), NAVY_MID),
                    ("BOX", (0, 0), (-1, -1), 1, NAVY_BORDER),
                    ("LINEBELOW", (0, 0), (-1, 0), 0.8, BLUE_ACCENT),
                    ("LINEBELOW", (0, 1), (-1, -2), 0.4, colors.HexColor("#1e293b")),
                    ("SPAN", (0, 0), (1, 0)),
                    ("LEFTPADDING", (0, 0), (-1, -1), 10),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                    ("TOPPADDING", (0, 0), (-1, -1), 7),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
                ]
            )
        )
        story.append(cover_meta_tbl)
        story.append(PageBreak())

        # ==========================================================
        # SECTION B: EXECUTIVE SUMMARY
        # ==========================================================
        story.append(self._section_heading("1. Executive Summary", styles))
        story.append(Spacer(1, 3 * mm))

        top_attack_display = (
            most_common_attack if attack_flows > 0 and most_common_attack != "BENIGN" else "None Detected (BENIGN)"
        )
        benign_pct = (benign_flows / total_flows * 100.0) if total_flows > 0 else 0.0

        exec_rows = [
            [
                Paragraph("Metric", styles["th"]),
                Paragraph("Observed Value", styles["th"]),
                Paragraph("Context", styles["th"]),
            ],
            [
                Paragraph("Total Network Flows Analysed", styles["td"]),
                Paragraph(f"<b>{total_flows:,}</b>", styles["td"]),
                Paragraph("Rows evaluated from uploaded CSV", styles["td"]),
            ],
            [
                Paragraph("Benign Flows", styles["td"]),
                Paragraph(f"<b>{benign_flows:,}</b> ({benign_pct:.2f}%)", styles["td"]),
                Paragraph("Classified as normal traffic by Level 1 GBDT", styles["td"]),
            ],
            [
                Paragraph("Detected Attack Flows", styles["td"]),
                Paragraph(f"<b>{attack_flows:,}</b>", styles["td"]),
                Paragraph("Flagged as malicious by Level 1 GBDT", styles["td"]),
            ],
            [
                Paragraph("Threat Percentage", styles["td"]),
                Paragraph(f"<b>{threat_pct:.2f}%</b> ({self._escape_xml(risk_level)} Severity Tier)", styles["td"]),
                Paragraph("Derived from attack flow proportion", styles["td"]),
            ],
            [
                Paragraph("Most Common Attack Category", styles["td"]),
                Paragraph(f"<b>{self._escape_xml(top_attack_display)}</b>", styles["td"]),
                Paragraph("Dominant Level 2 multiclass prediction", styles["td"]),
            ],
            [
                Paragraph("Overall Analysis Status", styles["td"]),
                Paragraph(f"<b>{self._escape_xml(status)}</b>", styles["td"]),
                Paragraph(f"Persisted as Analysis Record #{self._escape_xml(analysis_id)}", styles["td"]),
            ],
        ]
        exec_tbl = Table(exec_rows, colWidths=[56 * mm, 56 * mm, 62 * mm])
        exec_tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), NAVY_MID),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, SLATE_50]),
                    ("GRID", (0, 0), (-1, -1), 0.5, SLATE_200),
                    ("LEFTPADDING", (0, 0), (-1, -1), 7),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ]
            )
        )
        story.append(exec_tbl)
        story.append(Spacer(1, 3.5 * mm))

        # Automated narrative strictly grounded in actual values
        if attack_flows == 0:
            exec_narrative = (
                f"Automated analysis of <b>{self._escape_xml(filename)}</b> (Record #{self._escape_xml(analysis_id)}) "
                f"evaluated <b>{total_flows:,}</b> network packet flows. All {total_flows:,} flows (100.00%) were "
                f"classified as <b>BENIGN</b>, yielding a <b>0.00%</b> threat rate ({self._escape_xml(risk_level)} Risk Tier)."
            )
        else:
            malicious_cats = [d for d in attack_dist if d.get("label") != "BENIGN"]
            cat_count = len(malicious_cats)
            exec_narrative = (
                f"Automated analysis of <b>{self._escape_xml(filename)}</b> (Record #{self._escape_xml(analysis_id)}) "
                f"evaluated <b>{total_flows:,}</b> network flows, identifying <b>{attack_flows:,}</b> malicious flows "
                f"(<b>{threat_pct:.2f}%</b> threat rate; derived severity tier: <b>{self._escape_xml(risk_level)}</b>) "
                f"and <b>{benign_flows:,}</b> benign flows ({benign_pct:.2f}%). Level 2 multiclass classification "
                f"detected <b>{cat_count}</b> distinct attack {'category' if cat_count == 1 else 'categories'}, "
                f"with <b>{self._escape_xml(top_attack_display)}</b> representing the primary threat vector."
            )
        story.append(Paragraph(exec_narrative, styles["body"]))
        story.append(Spacer(1, 5 * mm))

        # ==========================================================
        # SECTION C: DATASET INFORMATION
        # ==========================================================
        story.append(self._section_heading("2. Dataset Information", styles))
        story.append(Spacer(1, 3 * mm))

        ds_rows = [
            [Paragraph("Property", styles["th"]), Paragraph("Value", styles["th"])],
            [Paragraph("Uploaded CSV Filename", styles["td"]), Paragraph(self._escape_xml(filename), styles["td"])],
            [Paragraph("Total Records Evaluated", styles["td"]), Paragraph(f"{total_flows:,} flow records", styles["td"])],
            [
                Paragraph("Available Network Traffic Features", styles["td"]),
                Paragraph(
                    f"{len(feature_names)} aligned numerical CIC-IDS2017 flow features"
                    if feature_names
                    else "Not available",
                    styles["td"],
                ),
            ],
            [Paragraph("Analysis Timestamp", styles["td"]), Paragraph(self._escape_xml(analysis_date_fmt), styles["td"])],
            [
                Paragraph("Supported Prediction Categories", styles["td"]),
                Paragraph(
                    f"{len(supported_categories)} classes: " + self._escape_xml(", ".join(supported_categories))
                    if supported_categories
                    else "Not available",
                    styles["td"],
                ),
            ],
        ]
        ds_tbl = Table(ds_rows, colWidths=[56 * mm, 118 * mm])
        ds_tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), NAVY_MID),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, SLATE_50]),
                    ("GRID", (0, 0), (-1, -1), 0.5, SLATE_200),
                    ("LEFTPADDING", (0, 0), (-1, -1), 7),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ]
            )
        )
        story.append(ds_tbl)

        if feature_names:
            story.append(Spacer(1, 2.5 * mm))
            story.append(
                Paragraph(
                    "<b>Aligned Input Features (46):</b> " + self._escape_xml(", ".join(feature_names)),
                    styles["muted"],
                )
            )
        story.append(Spacer(1, 5 * mm))

        # ==========================================================
        # SECTION D: THREAT DETECTION RESULTS
        # ==========================================================
        story.append(self._section_heading("3. Threat Detection Results", styles))
        story.append(Spacer(1, 3 * mm))

        # Charts side by side (Benign vs Attack + Attack Category breakdown)
        bva_buf = self._render_benign_vs_attack_chart(benign_flows, attack_flows)
        cat_buf = self._render_attack_categories_chart(attack_dist)

        if cat_buf is not None:
            chart_row = Table(
                [[Image(bva_buf, width=78 * mm, height=48 * mm), Image(cat_buf, width=92 * mm, height=48 * mm)]],
                colWidths=[80 * mm, 94 * mm],
            )
            chart_row.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "MIDDLE"), ("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 0)]))
            story.append(chart_row)
        else:
            story.append(Image(bva_buf, width=96 * mm, height=58 * mm))
            story.append(
                Paragraph(
                    "<i>No malicious attack categories were detected; category breakdown chart omitted.</i>",
                    styles["muted"],
                )
            )
        story.append(Spacer(1, 3.5 * mm))

        # Attack Category Breakdown Table
        if attack_dist:
            cat_rows = [
                [
                    Paragraph("Predicted Category", styles["th"]),
                    Paragraph("Flow Count", styles["th"]),
                    Paragraph("Dataset Share", styles["th"]),
                    Paragraph("Classification Role", styles["th"]),
                ]
            ]
            for item in attack_dist:
                lbl = str(item.get("label", "UNKNOWN"))
                cnt = int(item.get("count", 0))
                pct = float(item.get("percentage", 0.0))
                role = "Normal Traffic (Level 1)" if lbl == "BENIGN" else "Malicious Attack (Level 2)"
                cat_rows.append(
                    [
                        Paragraph(self._escape_xml(lbl), styles["td"]),
                        Paragraph(f"{cnt:,}", styles["td"]),
                        Paragraph(f"{pct:.2f}%", styles["td"]),
                        Paragraph(role, styles["td"]),
                    ]
                )
            cat_tbl = Table(cat_rows, colWidths=[64 * mm, 32 * mm, 32 * mm, 46 * mm], repeatRows=1)
            cat_tbl.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, 0), NAVY_MID),
                        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, SLATE_50]),
                        ("GRID", (0, 0), (-1, -1), 0.5, SLATE_200),
                        ("LEFTPADDING", (0, 0), (-1, -1), 7),
                        ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                        ("TOPPADDING", (0, 0), (-1, -1), 4.5),
                        ("BOTTOMPADDING", (0, 0), (-1, -1), 4.5),
                    ]
                )
            )
            story.append(cat_tbl)
            story.append(Spacer(1, 3.5 * mm))

        # Prediction Confidence Statistics (strictly from stored sample detections, never called accuracy)
        conf_values = [
            float(d["confidence"])
            for d in recent_detections
            if isinstance(d, dict) and isinstance(d.get("confidence"), (int, float))
        ]
        story.append(Paragraph("Prediction Confidence Statistics (Stored Sample Flows)", styles["h2"]))
        if conf_values:
            avg_conf = sum(conf_values) / len(conf_values)
            min_conf = min(conf_values)
            max_conf = max(conf_values)
            conf_note = (
                f"Across the <b>{len(conf_values)}</b> stored sample flow predictions returned by the classifier, "
                f"model output probability confidence ranged from <b>{min_conf:.1f}%</b> to <b>{max_conf:.1f}%</b> "
                f"(mean: <b>{avg_conf:.1f}%</b>). <i>Note: Prediction confidence reflects classifier probability on individual "
                f"flows and is not a measure of ground-truth accuracy on the uploaded CSV.</i>"
            )
            story.append(Paragraph(conf_note, styles["body"]))
        else:
            story.append(Paragraph("Prediction confidence statistics: Not available for this record.", styles["muted"]))

        if recent_detections:
            story.append(Spacer(1, 2.5 * mm))
            det_rows = [
                [
                    Paragraph("Flow #", styles["th"]),
                    Paragraph("Binary Output", styles["th"]),
                    Paragraph("Attack Category", styles["th"]),
                    Paragraph("Confidence", styles["th"]),
                    Paragraph("Derived Severity", styles["th"]),
                ]
            ]
            for det in recent_detections[:12]:
                det_rows.append(
                    [
                        Paragraph(f"#{det.get('flow_index', '—')}", styles["td"]),
                        Paragraph(self._escape_xml(det.get("binary_prediction", "—")), styles["td"]),
                        Paragraph(self._escape_xml(det.get("attack_type", "—")), styles["td"]),
                        Paragraph(f"{det.get('confidence', '—')}%", styles["td"]),
                        Paragraph(self._escape_xml(det.get("risk", "—")), styles["td"]),
                    ]
                )
            det_tbl = Table(det_rows, colWidths=[24 * mm, 32 * mm, 58 * mm, 30 * mm, 30 * mm], repeatRows=1)
            det_tbl.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, 0), NAVY_MID),
                        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, SLATE_50]),
                        ("GRID", (0, 0), (-1, -1), 0.5, SLATE_200),
                        ("LEFTPADDING", (0, 0), (-1, -1), 6),
                        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                        ("TOPPADDING", (0, 0), (-1, -1), 4),
                        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                    ]
                )
            )
            story.append(det_tbl)
            if len(recent_detections) > 12:
                story.append(
                    Paragraph(
                        f"Showing first 12 of {len(recent_detections)} stored sample flow predictions.",
                        styles["muted"],
                    )
                )

        story.append(Spacer(1, 5 * mm))

        # ==========================================================
        # SECTION E: TRAFFIC PREDICTION
        # ==========================================================
        story.append(self._section_heading("4. Network Traffic Volume Prediction", styles))
        story.append(Spacer(1, 3 * mm))

        current_mb = (forecast_details or {}).get("current_traffic_mb")
        pred_mb = (
            (forecast_details or {}).get("predicted_traffic_mb")
            if (forecast_details or {}).get("predicted_traffic_mb") is not None
            else traffic_forecast_val
        )
        forecaster_name = model_info.get("traffic_forecaster") or "Random Forest Regressor"

        tr_rows = [
            [Paragraph("Traffic Telemetry Field", styles["th"]), Paragraph("Value", styles["th"])],
            [
                Paragraph("Current Observed Traffic Volume", styles["td"]),
                Paragraph(
                    f"{current_mb} MB/min (Timestamp: {self._escape_xml((forecast_details or {}).get('current_timestamp', 'Not available'))})"
                    if current_mb is not None
                    else "Not available",
                    styles["td"],
                ),
            ],
            [
                Paragraph("Predicted Next-Minute Traffic Volume", styles["td"]),
                Paragraph(
                    f"<b>{pred_mb} MB/min</b> (Target: {self._escape_xml((forecast_details or {}).get('next_timestamp', 'Next 1-min interval'))})"
                    if pred_mb is not None
                    else "Not available",
                    styles["td"],
                ),
            ],
            [
                Paragraph("Forecast Trend / Delta", styles["td"]),
                Paragraph(
                    f"{self._escape_xml((forecast_details or {}).get('display_change', 'N/A'))} ({self._escape_xml((forecast_details or {}).get('trend', '—'))})"
                    if forecast_details
                    else "Not available",
                    styles["td"],
                ),
            ],
            [Paragraph("Forecast Model Name", styles["td"]), Paragraph(self._escape_xml(forecaster_name), styles["td"])],
        ]
        tr_tbl = Table(tr_rows, colWidths=[64 * mm, 110 * mm])
        tr_tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), NAVY_MID),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, SLATE_50]),
                    ("GRID", (0, 0), (-1, -1), 0.5, SLATE_200),
                    ("LEFTPADDING", (0, 0), (-1, -1), 7),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                    ("TOPPADDING", (0, 0), (-1, -1), 4.5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4.5),
                ]
            )
        )
        story.append(tr_tbl)
        story.append(Spacer(1, 2.5 * mm))

        notice_tbl = Table(
            [
                [
                    Paragraph(
                        "<b>Forecast Scope Clarification:</b> The AegisNet traffic forecasting module predicts "
                        "<b>aggregate network traffic volume (MB/min)</b> from historical 1-minute time-series intervals "
                        "for capacity planning. <b>It does not predict whether a cyberattack will occur.</b>",
                        styles["notice"],
                    )
                ]
            ],
            colWidths=[174 * mm],
        )
        notice_tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#e0f2fe")),
                    ("BOX", (0, 0), (-1, -1), 0.8, BLUE_ACCENT),
                    ("LEFTPADDING", (0, 0), (-1, -1), 8),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                    ("TOPPADDING", (0, 0), (-1, -1), 6),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        story.append(notice_tbl)

        tr_chart_buf = self._render_traffic_history_chart(traffic_history, forecast_details)
        if tr_chart_buf is not None:
            story.append(Spacer(1, 3 * mm))
            story.append(Image(tr_chart_buf, width=172 * mm, height=62 * mm))
        story.append(Spacer(1, 5 * mm))

        # ==========================================================
        # SECTION F: MODEL INFORMATION (DISTINCT FROM UPLOADED CSV RESULTS)
        # ==========================================================
        story.append(self._section_heading("5. Model Information & Held-Out Benchmark Reference", styles))
        story.append(Spacer(1, 2.5 * mm))
        story.append(
            Paragraph(
                "The metrics below describe the <b>offline held-out test benchmarks</b> of the deployed AegisNet models "
                "on the CIC-IDS2017 benchmark test splits. They are system-level reference metrics and are distinct from "
                "the uploaded CSV prediction summary in Sections 1 and 3.",
                styles["muted"],
            )
        )
        story.append(Spacer(1, 2.5 * mm))

        bin_eval = (eval_report.get("binary") or {}) if eval_report.get("available") else {}
        mc_eval = (eval_report.get("multiclass") or {}) if eval_report.get("available") else {}
        tr_eval = (eval_report.get("traffic") or {}) if eval_report.get("available") else {}

        bin_bench = (
            f"Test Acc: {bin_eval['accuracy']*100:.2f}%, Recall: {bin_eval['recall']*100:.2f}%, F1: {bin_eval['f1_score']*100:.2f}%"
            if isinstance(bin_eval.get("accuracy"), (int, float))
            else "Not available"
        )
        mc_bench = (
            f"Test Acc: {mc_eval['accuracy']*100:.2f}%, Weighted F1: {mc_eval['weighted_f1']*100:.2f}%"
            if isinstance(mc_eval.get("accuracy"), (int, float))
            else "Not available"
        )
        tr_bench = (
            f"MAE: {tr_eval['mae_mb']:.2f} MB, RMSE: {tr_eval['rmse_mb']:.2f} MB, R²: {tr_eval['r2_score']:.4f}"
            if isinstance(tr_eval.get("r2_score"), (int, float))
            else "Not available"
        )

        mod_rows = [
            [
                Paragraph("Pipeline Stage", styles["th"]),
                Paragraph("Model Used", styles["th"]),
                Paragraph("Input Features", styles["th"]),
                Paragraph("Held-Out Benchmark (CIC-IDS2017)", styles["th"]),
            ],
            [
                Paragraph("Level 1 Binary Classifier", styles["td"]),
                Paragraph(self._escape_xml(record.get("binary_model_name") or model_info.get("binary_model") or "Not available"), styles["td"]),
                Paragraph(str(model_info.get("feature_count") or len(feature_names) or "46"), styles["td"]),
                Paragraph(bin_bench, styles["td"]),
            ],
            [
                Paragraph("Level 2 Multiclass Classifier", styles["td"]),
                Paragraph(self._escape_xml(record.get("multiclass_model_name") or model_info.get("multiclass_model") or "Not available"), styles["td"]),
                Paragraph(str(model_info.get("feature_count") or len(feature_names) or "46"), styles["td"]),
                Paragraph(mc_bench, styles["td"]),
            ],
            [
                Paragraph("Traffic Volume Forecaster", styles["td"]),
                Paragraph(self._escape_xml(forecaster_name), styles["td"]),
                Paragraph(str(tr_eval.get("feature_count") or "16"), styles["td"]),
                Paragraph(tr_bench, styles["td"]),
            ],
        ]
        mod_tbl = Table(mod_rows, colWidths=[38 * mm, 48 * mm, 24 * mm, 64 * mm], repeatRows=1)
        mod_tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), NAVY_MID),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, SLATE_50]),
                    ("GRID", (0, 0), (-1, -1), 0.5, SLATE_200),
                    ("LEFTPADDING", (0, 0), (-1, -1), 6),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        story.append(mod_tbl)
        story.append(Spacer(1, 5 * mm))

        # ==========================================================
        # SECTION G: CONCLUSION & ANALYST DISCLAIMER
        # ==========================================================
        conclusion_block = [self._section_heading("6. Conclusion &amp; Security Analyst Disclaimer", styles), Spacer(1, 3 * mm)]

        if attack_flows == 0:
            conclusion_text = (
                f"Based on the saved evaluation of <b>{self._escape_xml(filename)}</b> (Record #{self._escape_xml(analysis_id)}), "
                f"no malicious network flows were detected across {total_flows:,} analysed records. Routine perimeter monitoring "
                f"should continue, and traffic capacity alerts should account for the forecasted next-minute volume"
                f"{f' of {pred_mb} MB/min' if pred_mb is not None else ''}."
            )
        else:
            conclusion_text = (
                f"Analysis of <b>{self._escape_xml(filename)}</b> (Record #{self._escape_xml(analysis_id)}) identified "
                f"<b>{attack_flows:,}</b> potentially malicious flows ({threat_pct:.2f}% threat rate, {self._escape_xml(risk_level)} severity tier), "
                f"predominantly categorized as <b>{self._escape_xml(top_attack_display)}</b>. Security operations teams should "
                f"prioritize packet-level investigation of flagged flow indices and correlate alerts against firewall and IDS logs."
            )
        conclusion_block.append(Paragraph(conclusion_text, styles["body"]))
        conclusion_block.append(Spacer(1, 3 * mm))

        disclaimer_tbl = Table(
            [
                [
                    Paragraph(
                        "<b>Disclaimer:</b> All classifications, attack categories, confidence scores, and traffic forecasts in "
                        "this report are machine-learning model-generated estimates derived from flow-level features. They do not "
                        "constitute definitive proof of compromise or absence of threats and should be reviewed and validated by "
                        "a qualified cybersecurity analyst before taking remediation actions.",
                        styles["notice"],
                    )
                ]
            ],
            colWidths=[174 * mm],
        )
        disclaimer_tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, -1), SLATE_100),
                    ("BOX", (0, 0), (-1, -1), 0.7, SLATE_500),
                    ("LEFTPADDING", (0, 0), (-1, -1), 8),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                    ("TOPPADDING", (0, 0), (-1, -1), 6),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        conclusion_block.append(disclaimer_tbl)
        story.append(KeepTogether(conclusion_block))

        report_meta = {
            "analysis_id": analysis_id,
            "filename": filename,
        }
        doc.build(
            story,
            canvasmaker=lambda *args, **kwargs: NumberedReportCanvas(*args, report_meta=report_meta, **kwargs),
        )
        buffer.seek(0)
        return buffer

