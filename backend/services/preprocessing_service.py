import numpy as np
import pandas as pd
from backend.config import Config
from backend.services.model_service import ModelService


class PreprocessingService:
    SENTINEL_COLS = (
        'Init_Win_bytes_forward',
        'Init_Win_bytes_backward',
        'min_seg_size_forward',
        'Fwd Header Length',
        'Flow Duration',
    )

    def __init__(self):
        self.model_service = ModelService()

    def preprocess_df(self, df: pd.DataFrame):
        if df is None or not isinstance(df, pd.DataFrame) or df.empty or len(df) == 0:
            raise ValueError("Uploaded CSV contains no network flow records (0 rows).")

        if len(df) > Config.MAX_CSV_ROWS:
            raise ValueError(
                f"Uploaded CSV has {len(df):,} rows, exceeding the {Config.MAX_CSV_ROWS:,}-row processing limit."
            )

        required_cols = self.model_service.feature_names
        if not required_cols:
            raise RuntimeError("Model feature schema is unavailable.")

        # 1. Strip column names & resolve first occurrence of duplicates without copying entire df
        stripped_cols = [str(c).strip() for c in df.columns]
        first_col_pos = {}
        for pos, col_name in enumerate(stripped_cols):
            if col_name not in first_col_pos:
                first_col_pos[col_name] = pos

        # 2. Check for missing required features
        missing_cols = [col for col in required_cols if col not in first_col_pos]
        if missing_cols:
            preview = ", ".join(missing_cols[:8])
            suffix = f" (+{len(missing_cols) - 8} more)" if len(missing_cols) > 8 else ""
            raise ValueError(f"Missing {len(missing_cols)} required features: {preview}{suffix}")

        # 3. Select exact 46 features in exact training order (ignores extra & duplicate columns)
        col_positions = [first_col_pos[col] for col in required_cols]
        X = df.iloc[:, col_positions].copy()
        X.columns = required_cols

        # 4. Coerce all feature columns safely to numeric float64
        has_any_valid_numeric = False
        for col in required_cols:
            if not pd.api.types.is_numeric_dtype(X[col]):
                X[col] = pd.to_numeric(X[col], errors='coerce')
            else:
                X[col] = X[col].astype(np.float64)

            if not has_any_valid_numeric and np.isfinite(X[col].to_numpy(dtype=np.float64, na_value=np.nan)).any():
                has_any_valid_numeric = True

        if not has_any_valid_numeric:
            raise ValueError("Uploaded CSV contains no valid numeric values in required feature columns.")

        # 5. Vectorized conversion of negative sentinel values (< 0) to NaN before median imputation
        for col in self.SENTINEL_COLS:
            if col in X.columns:
                X[col] = X[col].mask(X[col] < 0, np.nan)

        # 6. Replace Inf / -Inf with NaN and impute with column median / 0
        X = X.replace([np.inf, -np.inf], np.nan)
        medians = X.median(numeric_only=True)
        X = X.fillna(medians).fillna(0.0)

        # 7. Return unscaled float64 feature matrix in exact 46-feature training order
        # (Classification models were trained directly on unscaled raw feature values)
        X_unscaled = X.to_numpy(dtype=np.float64)

        if X_unscaled.ndim != 2 or X_unscaled.shape[1] != len(required_cols):
            raise ValueError("Preprocessed feature matrix shape mismatch.")

        if not np.isfinite(X_unscaled).all():
            X_unscaled = np.nan_to_num(X_unscaled, nan=0.0, posinf=0.0, neginf=0.0)

        return X, X_unscaled
