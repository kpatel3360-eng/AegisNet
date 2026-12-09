import os

BINARY_MAGIC_SIGNATURES = (
    b"PK\x03\x04",      # ZIP / XLSX / DOCX
    b"%PDF-",           # PDF
    b"MZ",              # Windows PE/EXE
    b"\x7fELF",         # ELF binary
    b"\x89PNG\r\n\x1a\n",  # PNG
    b"\xff\xd8\xff",    # JPEG
    b"GIF87a",          # GIF
    b"GIF89a",          # GIF
)


def allowed_file(filename, allowed_extensions):
    if not filename or "." not in filename:
        return False
    ext = filename.rsplit(".", 1)[1].lower()
    return ext in allowed_extensions


def _looks_like_text_csv(sample_bytes: bytes) -> tuple[bool, str | None]:
    if not sample_bytes or not sample_bytes.strip():
        return False, "Uploaded CSV file is empty."

    if b"\x00" in sample_bytes:
        return False, "Invalid file content. Binary files are not allowed."

    for sig in BINARY_MAGIC_SIGNATURES:
        if sample_bytes.startswith(sig):
            return False, "Invalid file content. Uploaded file is not a valid CSV."

    # Verify sample decodes cleanly as UTF-8 or CP1252 (CIC-IDS2017 uses CP1252/UTF-8)
    decoded = None
    for enc in ("utf-8-sig", "cp1252", "latin-1"):
        try:
            decoded = sample_bytes.decode(enc)
            break
        except UnicodeDecodeError:
            continue

    if decoded is None:
        return False, "Unable to decode uploaded CSV text encoding."

    first_line = decoded.splitlines()[0] if decoded.splitlines() else ""
    if "," not in first_line and ";" not in first_line and "\t" not in first_line:
        return False, "Malformed CSV header. Expected comma-separated columns."

    return True, None


def validate_csv_file(file, max_bytes=100 * 1024 * 1024):
    if not file or not file.filename or not file.filename.strip():
        return False, "No file provided or empty filename."

    # Reject hidden traversal hints in raw name; actual saving also sanitizes basename
    raw_name = os.path.basename(file.filename.replace("\\", "/"))
    if not allowed_file(raw_name, {"csv"}):
        return False, "Invalid file format. Only CSV files (.csv) are allowed."

    # Check exact byte size
    try:
        file.stream.seek(0, os.SEEK_END)
        size = file.stream.tell()
        file.stream.seek(0)
    except Exception:
        raw_bytes = file.read()
        size = len(raw_bytes)
        file.stream.seek(0)

    if size == 0:
        return False, "Uploaded CSV file is empty (0 bytes)."

    if size > max_bytes:
        return False, f"File size exceeds {max_bytes / (1024 * 1024):.0f} MB limit."

    # Inspect leading bytes for content validation (without reading huge files twice)
    sample = file.stream.read(8192)
    file.stream.seek(0)
    is_text_csv, content_err = _looks_like_text_csv(sample)
    if not is_text_csv:
        return False, content_err

    return True, None


def validate_dataframe_features(df, required_features):
    df_cols = [str(c).strip() for c in df.columns]
    missing = [f for f in required_features if f not in df_cols]
    if missing:
        return False, missing
    return True, []
