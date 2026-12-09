"""
Reproducible Held-Out Model Evaluation Script for AegisNet.

Evaluates the already-trained production models on their held-out test datasets
using the exact preprocessing and feature order used during training:
  1. Level 1 Binary Classifier (binary_gradient_boosting.joblib) on test.parquet
  2. Level 2 Multiclass Classifier (multiclass_random_forest_balanced.joblib) on test.parquet
  3. Traffic Volume Forecaster (network_traffic_forecaster.joblib) on the 20% chronological
     held-out test split of network_traffic_timeseries.parquet

Does NOT retrain or modify any trained model files.
Saves structured evaluation metrics to models/evaluation_report.json.
"""

import json
import os
import sys
from datetime import datetime, timezone

import numpy as np
import pandas as pd
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    mean_absolute_error,
    precision_recall_fscore_support,
    precision_score,
    r2_score,
    recall_score,
    root_mean_squared_error,
)

# Ensure project root is importable
PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from backend.config import Config
from backend.services.model_service import ModelService


def evaluate_binary_model(model_service: ModelService, test_df: pd.DataFrame) -> dict:
    """Evaluate deployed Level 1 binary classifier on held-out test.parquet."""
    feature_names = model_service.feature_names
    X_test = test_df[feature_names].values
    y_true = test_df["Traffic_Type"].astype(str).values

    raw_preds = model_service.binary_model.predict(X_test)
    y_pred = model_service.binary_label_encoder.inverse_transform(raw_preds)

    labels = ["BENIGN", "ATTACK"]
    cm = confusion_matrix(y_true, y_pred, labels=labels)
    tn, fp, fn, tp = (int(cm[0, 0]), int(cm[0, 1]), int(cm[1, 0]), int(cm[1, 1]))

    accuracy = float(accuracy_score(y_true, y_pred))
    precision = float(precision_score(y_true, y_pred, pos_label="ATTACK", zero_division=0))
    recall = float(recall_score(y_true, y_pred, pos_label="ATTACK", zero_division=0))
    f1 = float(f1_score(y_true, y_pred, pos_label="ATTACK", zero_division=0))

    w_prec = float(precision_score(y_true, y_pred, average="weighted", zero_division=0))
    w_rec = float(recall_score(y_true, y_pred, average="weighted", zero_division=0))
    w_f1 = float(f1_score(y_true, y_pred, average="weighted", zero_division=0))
    benign_recall = float(recall_score(y_true, y_pred, pos_label="BENIGN", zero_division=0))

    class_meta = model_service.classification_metadata or {}
    train_rows = class_meta.get("training_rows", 2017889)

    return {
        "model_name": "Gradient Boosting Classifier (LightGBM GBDT)",
        "model_type": type(model_service.binary_model).__name__,
        "model_file": os.path.basename(Config.BINARY_MODEL_PATH),
        "task": "Binary Classification",
        "training_dataset": f"CIC-IDS2017 Train Split ({train_rows:,} deduplicated flows)",
        "evaluation_dataset": f"CIC-IDS2017 Held-Out Test Split (test.parquet, {len(test_df):,} flows)",
        "feature_count": len(feature_names),
        "supported_classes": [str(c) for c in model_service.binary_label_encoder.classes_],
        "test_samples": int(len(test_df)),
        "accuracy": accuracy,
        "precision": precision,
        "recall": recall,
        "f1_score": f1,
        "weighted_precision": w_prec,
        "weighted_recall": w_rec,
        "weighted_f1": w_f1,
        "benign_recall": benign_recall,
        "confusion_matrix": {
            "labels": labels,
            "matrix": [[tn, fp], [fn, tp]],
            "tn": tn,
            "fp": fp,
            "fn": fn,
            "tp": tp,
        },
        "comparison_models": class_meta.get("binary_models", {}),
    }


def evaluate_multiclass_model(model_service: ModelService, test_df: pd.DataFrame) -> dict:
    """Evaluate deployed Level 2 multiclass classifier on held-out test.parquet."""
    feature_names = model_service.feature_names
    X_test = test_df[feature_names].values
    y_true = test_df["Label"].astype(str).values

    raw_preds = model_service.multiclass_model.predict(X_test)
    y_pred = model_service.label_encoder.inverse_transform(raw_preds)

    encoder_classes = [str(c) for c in model_service.label_encoder.classes_]

    accuracy = float(accuracy_score(y_true, y_pred))
    w_prec = float(precision_score(y_true, y_pred, labels=encoder_classes, average="weighted", zero_division=0))
    w_rec = float(recall_score(y_true, y_pred, labels=encoder_classes, average="weighted", zero_division=0))
    w_f1 = float(f1_score(y_true, y_pred, labels=encoder_classes, average="weighted", zero_division=0))

    m_prec = float(precision_score(y_true, y_pred, labels=encoder_classes, average="macro", zero_division=0))
    m_rec = float(recall_score(y_true, y_pred, labels=encoder_classes, average="macro", zero_division=0))
    m_f1 = float(f1_score(y_true, y_pred, labels=encoder_classes, average="macro", zero_division=0))

    precs, recs, f1s, supports = precision_recall_fscore_support(
        y_true, y_pred, labels=encoder_classes, zero_division=0
    )

    per_class = []
    for idx, cls_name in enumerate(encoder_classes):
        per_class.append({
            "label": cls_name,
            "precision": float(precs[idx]),
            "recall": float(recs[idx]),
            "f1_score": float(f1s[idx]),
            "support": int(supports[idx]),
        })

    cm = confusion_matrix(y_true, y_pred, labels=encoder_classes)
    cm_matrix = [[int(val) for val in row] for row in cm]

    class_meta = model_service.classification_metadata or {}
    train_rows = class_meta.get("training_rows", 2017889)
    class_weight = getattr(model_service.multiclass_model, "class_weight", None)

    return {
        "model_name": (
            f"Random Forest Classifier (LightGBM RF, class_weight={class_weight})"
            if class_weight
            else "Random Forest Classifier (LightGBM RF)"
        ),
        "model_type": type(model_service.multiclass_model).__name__,
        "model_file": os.path.basename(Config.MULTICLASS_MODEL_PATH),
        "task": "Multiclass Classification",
        "training_dataset": f"CIC-IDS2017 Train Split ({train_rows:,} deduplicated flows)",
        "evaluation_dataset": f"CIC-IDS2017 Held-Out Test Split (test.parquet, {len(test_df):,} flows)",
        "feature_count": len(feature_names),
        "supported_classes": encoder_classes,
        "test_samples": int(len(test_df)),
        "accuracy": accuracy,
        "weighted_precision": w_prec,
        "weighted_recall": w_rec,
        "weighted_f1": w_f1,
        "macro_precision": m_prec,
        "macro_recall": m_rec,
        "macro_f1": m_f1,
        "per_class": per_class,
        "confusion_matrix": {
            "labels": encoder_classes,
            "matrix": cm_matrix,
        },
        "comparison_models": class_meta.get("multiclass_models", {}),
    }


def evaluate_traffic_model(model_service: ModelService) -> dict:
    """Evaluate deployed traffic volume forecaster on held-out 20% chronological test split."""
    ts_df = pd.read_parquet(Config.TRAFFIC_TIMESERIES_PATH, engine="pyarrow")
    ts_df["Timestamp"] = pd.to_datetime(ts_df["Timestamp"])
    ts_df = ts_df.sort_values("Timestamp").reset_index(drop=True)

    df_fe = ts_df.copy()
    df_fe["hour"] = df_fe["Timestamp"].dt.hour
    df_fe["minute"] = df_fe["Timestamp"].dt.minute
    df_fe["day_of_week"] = df_fe["Timestamp"].dt.dayofweek

    for lag in [1, 2, 3, 5, 10]:
        df_fe[f"lag_{lag}"] = df_fe["Total_Bytes"].shift(lag)

    df_fe["rolling_mean_5"] = df_fe["Total_Bytes"].rolling(5).mean()
    df_fe["rolling_mean_10"] = df_fe["Total_Bytes"].rolling(10).mean()
    df_fe["rolling_std_10"] = df_fe["Total_Bytes"].rolling(10).std()
    df_fe["target"] = df_fe["Total_Bytes"].shift(-1)

    df_clean = df_fe.dropna().reset_index(drop=True)
    split_idx = int(len(df_clean) * 0.8)
    train_df = df_clean.iloc[:split_idx].copy()
    test_df = df_clean.iloc[split_idx:].copy()

    traffic_meta = model_service.traffic_metadata or {}
    feature_cols = traffic_meta.get("feature_names") or [
        "hour", "minute", "day_of_week",
        "lag_1", "lag_2", "lag_3", "lag_5", "lag_10",
        "rolling_mean_5", "rolling_mean_10", "rolling_std_10",
        "Total_Packets", "Flow_Count", "Avg_Flow_Bytes", "Avg_Flow_Packets", "Attack_Percentage",
    ]

    X_test = test_df[feature_cols]
    y_true = test_df["target"].values
    y_pred = np.maximum(0.0, model_service.forecaster_model.predict(X_test))

    mae_bytes = float(mean_absolute_error(y_true, y_pred))
    rmse_bytes = float(root_mean_squared_error(y_true, y_pred))
    r2 = float(r2_score(y_true, y_pred))

    series = []
    for ts, actual_b, pred_b in zip(test_df["Timestamp"], y_true, y_pred):
        actual_mb = float(actual_b) / 1e6
        pred_mb = float(pred_b) / 1e6
        series.append({
            "timestamp": str(ts),
            "actual_mb": round(actual_mb, 3),
            "predicted_mb": round(pred_mb, 3),
            "abs_error_mb": round(abs(actual_mb - pred_mb), 3),
        })

    return {
        "model_name": traffic_meta.get("model_name", "Random Forest Regressor"),
        "model_type": type(model_service.forecaster_model).__name__,
        "model_file": os.path.basename(Config.FORECASTER_MODEL_PATH),
        "task": "Time-Series Regression (Next 1-Min Volume)",
        "training_dataset": (
            f"CIC-IDS2017 1-Min Aggregated Train Split ({len(train_df):,} intervals, "
            f"{train_df['Timestamp'].min()} to {train_df['Timestamp'].max()})"
        ),
        "evaluation_dataset": (
            f"CIC-IDS2017 1-Min Aggregated Held-Out Test Split ({len(test_df):,} intervals, "
            f"{test_df['Timestamp'].min()} to {test_df['Timestamp'].max()})"
        ),
        "feature_count": len(feature_cols),
        "feature_names": feature_cols,
        "supported_outputs": ["Next 1-Minute Network Traffic Volume (Bytes / MB)"],
        "aggregation_interval": traffic_meta.get("aggregation_interval", "1 minute"),
        "test_samples": int(len(test_df)),
        "mae_bytes": mae_bytes,
        "rmse_bytes": rmse_bytes,
        "mae_mb": round(mae_bytes / 1e6, 4),
        "rmse_mb": round(rmse_bytes / 1e6, 4),
        "r2_score": r2,
        "actual_vs_predicted": series,
        "comparison_models": traffic_meta.get("evaluation_metrics", {}),
    }


def main():
    print("Initializing ModelService (loading trained models without retraining)...")
    model_service = ModelService()

    if not os.path.exists(Config.TEST_PARQUET_PATH):
        raise FileNotFoundError(f"Held-out test dataset not found: {Config.TEST_PARQUET_PATH}")
    if not os.path.exists(Config.TRAFFIC_TIMESERIES_PATH):
        raise FileNotFoundError(f"Traffic timeseries dataset not found: {Config.TRAFFIC_TIMESERIES_PATH}")

    print(f"Loading held-out cybersecurity test split from {Config.TEST_PARQUET_PATH}...")
    test_df = pd.read_parquet(Config.TEST_PARQUET_PATH, engine="pyarrow")

    print("Evaluating Level 1 Binary Classifier...")
    binary_report = evaluate_binary_model(model_service, test_df)

    print("Evaluating Level 2 Multiclass Classifier...")
    multiclass_report = evaluate_multiclass_model(model_service, test_df)

    print("Evaluating Network Traffic Forecaster...")
    traffic_report = evaluate_traffic_model(model_service)

    report = {
        "schema_version": "1.0",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "source_note": (
            "Metrics computed strictly on held-out test splits using existing trained models "
            "and exact training feature alignment."
        ),
        "binary": binary_report,
        "multiclass": multiclass_report,
        "traffic": traffic_report,
    }

    out_path = os.path.join(Config.MODELS_DIR, "evaluation_report.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)

    print(f"Saved evaluation report to {out_path}")
    print(
        f"Summary -> Binary Acc: {binary_report['accuracy']:.6f} | "
        f"Multiclass Acc: {multiclass_report['accuracy']:.6f} (W-F1: {multiclass_report['weighted_f1']:.6f}) | "
        f"Traffic R2: {traffic_report['r2_score']:.6f}"
    )


if __name__ == "__main__":
    main()

