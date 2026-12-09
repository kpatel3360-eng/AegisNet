import React, { useRef, useState } from 'react';
import { X, UploadCloud, FileText, AlertCircle, Loader2, ShieldCheck } from 'lucide-react';
import { uploadAndAnalyzeCSV } from '../services/api';

export const FileUploadModal = ({ isOpen, onClose, onAnalysisComplete }) => {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef(null);

  if (!isOpen) return null;

  const resetAndClose = () => {
    if (loading) return;
    setError(null);
    onClose();
  };

  const handleFileChange = (selectedFile) => {
    setError(null);
    if (!selectedFile) return;

    if (!selectedFile.name.toLowerCase().endsWith('.csv')) {
      setError('Invalid file type. Only .csv files are supported by /api/analyze.');
      setFile(null);
      return;
    }

    if (selectedFile.size > 100 * 1024 * 1024) {
      setError('File size exceeds the 100 MB backend upload limit.');
      setFile(null);
      return;
    }

    setFile(selectedFile);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileChange(e.dataTransfer.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);

    try {
      const result = await uploadAndAnalyzeCSV(file);
      onAnalysisComplete(result, {
        fileName: file.name,
        analyzedAt: new Date().toISOString(),
      });
      setFile(null);
      onClose();
    } catch (err) {
      setError(err.message || 'Error processing network traffic CSV file.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
    >
      <div className="soc-panel w-full max-w-lg rounded-xl p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-sky-500/25 bg-sky-500/10 text-sky-400">
              <UploadCloud className="h-5 w-5" />
            </div>
            <div>
              <h3 id="upload-modal-title" className="text-sm font-semibold text-white">
                Analyze Network Flow CSV
              </h3>
              <p className="text-xs text-slate-400">
                Runs Level 1 Binary & Level 2 Multiclass ML inference
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            disabled={loading}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Dropzone (relative container isolates the file input click target) */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => {
            if (!file && !loading && inputRef.current) {
              inputRef.current.click();
            }
          }}
          className={`relative mt-5 flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-7 text-center transition-colors ${
            dragOver
              ? 'border-sky-400 bg-sky-500/10'
              : file
              ? 'border-emerald-500/40 bg-emerald-500/5'
              : 'cursor-pointer border-slate-700/80 bg-[#080e1a] hover:border-slate-600'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".csv"
            disabled={loading}
            onChange={(e) => e.target.files && handleFileChange(e.target.files[0])}
            className="hidden"
          />

          {file ? (
            <div className="flex flex-col items-center gap-2">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                <FileText className="h-5 w-5" />
              </div>
              <p className="max-w-xs truncate font-mono text-xs font-medium text-white">
                {file.name}
              </p>
              <p className="text-[11px] text-slate-400 tabular-nums">
                {(file.size / (1024 * 1024)).toFixed(2)} MB · Ready for classification
              </p>
              <button
                type="button"
                disabled={loading}
                onClick={(e) => {
                  e.stopPropagation();
                  setFile(null);
                  setError(null);
                  if (inputRef.current) inputRef.current.value = '';
                }}
                className="mt-1 text-xs font-medium text-rose-400 hover:text-rose-300 hover:underline disabled:opacity-40"
              >
                Remove file
              </button>
            </div>
          ) : (
            <>
              <UploadCloud className="mb-3 h-9 w-9 text-slate-500" />
              <p className="text-xs font-medium text-slate-200">
                Drag & drop a CIC-IDS2017 compatible CSV file here
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                or click to browse local files (46 numerical features, max 100 MB)
              </p>
            </>
          )}
        </div>

        {/* Info footer */}
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-slate-800 bg-[#080e1a] px-3 py-2 text-[11px] text-slate-400">
          <ShieldCheck className="h-4 w-4 shrink-0 text-cyan-400" />
          <span>
            Evaluated in-memory via <code className="font-mono text-slate-300">POST /api/analyze</code>. Results immediately update Dashboard, Threat Detection, and Analytics views.
          </span>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-950/30 p-3 text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <div>
              <p className="font-semibold text-rose-200">Analysis Failed</p>
              <p className="mt-0.5 text-rose-300">{error}</p>
            </div>
          </div>
        )}

        {/* Action buttons */}
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={resetAndClose}
            disabled={loading}
            className="soc-btn-secondary"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleUpload}
            disabled={!file || loading}
            className="soc-btn-primary"
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Running ML Inference...
              </>
            ) : (
              'Run ML Analysis'
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
