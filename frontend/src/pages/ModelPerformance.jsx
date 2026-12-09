import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Cpu,
  ShieldCheck,
  Layers,
  Radio,
  AlertTriangle,
  RefreshCw,
  Search,
  CheckCircle2,
  FileCode2,
  Database,
  ArrowUpDown,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  BarChart,
  Bar,
} from 'recharts';
import { fetchModelsEvaluation, fetchModelsInfo } from '../services/api';
import {
  BinaryConfusionMatrix,
  MulticlassConfusionMatrix,
} from '../components/ConfusionMatrixHeatmap';
import { EmptyState, ErrorBanner, SectionHeader, SkeletonBlock } from '../components/ui/StateViews';

const LOW_RECALL_THRESHOLD = 0.8;

const fmtPct = (v) =>
  typeof v === 'number' && Number.isFinite(v) ? `${(v * 100).toFixed(2)}%` : 'Not available';

const fmtNum = (v, decimals = 4) =>
  typeof v === 'number' && Number.isFinite(v) ? v.toFixed(decimals) : 'Not available';

const fmtInt = (v) =>
  typeof v === 'number' && Number.isFinite(v) ? v.toLocaleString() : 'Not available';

const formatTimeShort = (ts) => {
  if (!ts) return '';
  const parts = String(ts).split(' ');
  return parts[1] ? `${parts[0].slice(5)} ${parts[1].slice(0, 5)}` : String(ts);
};

const RegressionTooltip = ({ active, payload }) => {
  if (!active || !payload || !payload.length) return null;
  const row = payload[0]?.payload;
  return (
    <div className="rounded-lg border border-slate-700/80 bg-[#080e1a]/95 px-3 py-2 text-xs shadow-xl">
      <p className="mb-1 font-mono text-[11px] text-slate-400">{row?.timestamp}</p>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="text-teal-300">Actual Volume</span>
          <span className="font-mono font-semibold text-white tabular-nums">
            {row?.actual_mb} MB
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-sky-300">Predicted Volume</span>
          <span className="font-mono font-semibold text-white tabular-nums">
            {row?.predicted_mb} MB
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-slate-800 pt-1">
          <span className="text-slate-400">Absolute Error</span>
          <span className="font-mono text-amber-300 tabular-nums">{row?.abs_error_mb} MB</span>
        </div>
      </div>
    </div>
  );
};

const ModelInfoCard = ({
  accentLabel,
  accentClass,
  modelName,
  modelType,
  task,
  featureCount,
  trainingDataset,
  evaluationDataset,
  supportedOutputs,
  modelFile,
}) => (
  <div className="soc-panel rounded-xl p-5 flex flex-col justify-between">
    <div>
      <div className="flex items-center justify-between gap-2">
        <span className={`text-[11px] font-semibold uppercase tracking-wider ${accentClass}`}>
          {accentLabel}
        </span>
        <span className="rounded border border-slate-800 bg-[#080e1a] px-2 py-0.5 font-mono text-[10px] text-slate-300">
          {task || 'Not available'}
        </span>
      </div>
      <h3 className="mt-2 text-sm font-semibold text-white">{modelName || 'Not available'}</h3>

      <dl className="mt-4 space-y-2 border-t border-slate-800/80 pt-3 text-xs">
        <div className="flex items-start justify-between gap-3">
          <dt className="text-slate-400 shrink-0">Model Type</dt>
          <dd className="font-mono text-right text-slate-200">{modelType || 'Not available'}</dd>
        </div>
        <div className="flex items-start justify-between gap-3">
          <dt className="text-slate-400 shrink-0">Input Features</dt>
          <dd className="font-mono text-right text-cyan-300 tabular-nums">
            {featureCount ?? 'Not available'}
          </dd>
        </div>
        <div className="flex items-start justify-between gap-3">
          <dt className="text-slate-400 shrink-0">Training Dataset</dt>
          <dd className="text-right text-slate-300">{trainingDataset || 'Not available'}</dd>
        </div>
        <div className="flex items-start justify-between gap-3">
          <dt className="text-slate-400 shrink-0">Evaluation Dataset</dt>
          <dd className="text-right text-slate-300">{evaluationDataset || 'Not available'}</dd>
        </div>
        <div className="flex items-start justify-between gap-3">
          <dt className="text-slate-400 shrink-0">Output Classes / Target</dt>
          <dd className="text-right text-slate-200">{supportedOutputs || 'Not available'}</dd>
        </div>
        <div className="flex items-start justify-between gap-3">
          <dt className="text-slate-400 shrink-0">Model File</dt>
          <dd className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-300">
            <FileCode2 className="h-3 w-3 text-slate-500 shrink-0" />
            <span className="truncate max-w-[180px]" title={modelFile}>
              {modelFile || 'Not available'}
            </span>
          </dd>
        </div>
      </dl>
    </div>
  </div>
);

export const ModelPerformance = () => {
  const [evaluation, setEvaluation] = useState(null);
  const [modelsInfo, setModelsInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [classSearch, setClassSearch] = useState('');
  const [showLowRecallOnly, setShowLowRecallOnly] = useState(false);
  const [classSort, setClassSort] = useState('encoder');
  const [trafficWindow, setTrafficWindow] = useState('last150');
  const [featureQuery, setFeatureQuery] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [evalRes, infoRes] = await Promise.all([
        fetchModelsEvaluation(),
        fetchModelsInfo().catch(() => null),
      ]);
      setEvaluation(evalRes);
      setModelsInfo(infoRes);
    } catch (err) {
      setError(err.message || 'Failed to load model evaluation report.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const binary = evaluation?.binary;
  const multiclass = evaluation?.multiclass;
  const traffic = evaluation?.traffic;

  const perClassRows = useMemo(() => {
    const rows = Array.isArray(multiclass?.per_class) ? multiclass.per_class : [];
    const q = classSearch.trim().toLowerCase();

    const filtered = rows.filter((row) => {
      if (showLowRecallOnly && row.recall >= LOW_RECALL_THRESHOLD) return false;
      if (q && !row.label.toLowerCase().includes(q)) return false;
      return true;
    });

    if (classSort === 'recall_asc') {
      return [...filtered].sort((a, b) => a.recall - b.recall);
    }
    if (classSort === 'f1_asc') {
      return [...filtered].sort((a, b) => a.f1_score - b.f1_score);
    }
    if (classSort === 'support_desc') {
      return [...filtered].sort((a, b) => b.support - a.support);
    }
    return filtered;
  }, [multiclass, classSearch, showLowRecallOnly, classSort]);

  const lowRecallCount = useMemo(() => {
    const rows = Array.isArray(multiclass?.per_class) ? multiclass.per_class : [];
    return rows.filter((r) => r.recall < LOW_RECALL_THRESHOLD).length;
  }, [multiclass]);

  const trafficSeries = useMemo(() => {
    const all = Array.isArray(traffic?.actual_vs_predicted) ? traffic.actual_vs_predicted : [];
    const slice =
      trafficWindow === 'first150'
        ? all.slice(0, 150)
        : trafficWindow === 'last150'
        ? all.slice(-150)
        : all;

    return slice.map((pt) => ({
      ...pt,
      shortTime: formatTimeShort(pt.timestamp),
    }));
  }, [traffic, trafficWindow]);

  const filteredFeatures = useMemo(() => {
    const feats = modelsInfo?.feature_names || [];
    const q = featureQuery.trim().toLowerCase();
    if (!q) return feats;
    return feats.filter((f) => f.toLowerCase().includes(q));
  }, [modelsInfo, featureQuery]);

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="soc-panel rounded-xl p-5 space-y-2">
          <SkeletonBlock className="h-5 w-64" />
          <SkeletonBlock className="h-3.5 w-96 max-w-full" />
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="soc-panel rounded-xl p-5 space-y-3">
              <SkeletonBlock className="h-4 w-32" />
              <SkeletonBlock className="h-5 w-48" />
              <SkeletonBlock className="h-24 w-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="soc-page-enter space-y-4">
        <ErrorBanner
          title="Unable to Load Model Evaluation Metrics"
          message={error}
          onRetry={loadData}
        />
      </div>
    );
  }

  if (!evaluation) {
    return (
      <EmptyState
        icon={Cpu}
        title="Model Evaluation Unavailable"
        description="No model evaluation data could be loaded from /api/models/evaluation."
      />
    );
  }

  return (
    <div className="soc-page-enter space-y-7">
      {/* Page Header */}
      <SectionHeader
        icon={Cpu}
        title="ML Model Performance & Evaluation"
        subtitle="Reproducible held-out test metrics, confusion matrices, per-class diagnostics, and regression error analysis"
        badge={
          <span
            className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium ${
              evaluation.available
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
            }`}
          >
            {evaluation.available
              ? `Held-Out Test Verified · ${evaluation.source_file}`
              : 'Partial Metadata Fallback'}
          </span>
        }
        action={
          <button type="button" onClick={loadData} className="soc-btn-secondary">
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Report
          </button>
        }
      />

      {!evaluation.available && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-950/20 px-4 py-3 text-xs text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <p className="font-semibold text-white">Evaluation Report Missing</p>
            <p className="mt-0.5 text-amber-200/90">
              {evaluation.message} Any unavailable metrics are marked as &ldquo;Not available&rdquo;.
            </p>
          </div>
        </div>
      )}

      {/* Model Information Cards */}
      <section aria-labelledby="model-cards-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="model-cards-heading" className="text-sm font-semibold text-white">
            Deployed Production Model Inventory
          </h2>
          {evaluation.generated_at && (
            <span className="font-mono text-[11px] text-slate-400">
              Evaluated: {new Date(evaluation.generated_at).toLocaleString()}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <ModelInfoCard
            accentLabel="Level 1 · Binary Classifier"
            accentClass="text-sky-400"
            modelName={binary?.model_name}
            modelType={binary?.model_type}
            task={binary?.task}
            featureCount={binary?.feature_count}
            trainingDataset={binary?.training_dataset}
            evaluationDataset={binary?.evaluation_dataset}
            supportedOutputs={
              Array.isArray(binary?.supported_classes) && binary.supported_classes.length
                ? binary.supported_classes.join(', ')
                : 'Not available'
            }
            modelFile={binary?.model_file}
          />

          <ModelInfoCard
            accentLabel="Level 2 · Multiclass Classifier"
            accentClass="text-cyan-400"
            modelName={multiclass?.model_name}
            modelType={multiclass?.model_type}
            task={multiclass?.task}
            featureCount={multiclass?.feature_count}
            trainingDataset={multiclass?.training_dataset}
            evaluationDataset={multiclass?.evaluation_dataset}
            supportedOutputs={
              Array.isArray(multiclass?.supported_classes) && multiclass.supported_classes.length
                ? `${multiclass.supported_classes.length} Attack & Benign Classes`
                : 'Not available'
            }
            modelFile={multiclass?.model_file}
          />

          <ModelInfoCard
            accentLabel="Phase 4 · Traffic Forecaster"
            accentClass="text-teal-400"
            modelName={traffic?.model_name}
            modelType={traffic?.model_type}
            task={traffic?.task}
            featureCount={traffic?.feature_count}
            trainingDataset={traffic?.training_dataset}
            evaluationDataset={traffic?.evaluation_dataset}
            supportedOutputs={
              Array.isArray(traffic?.supported_outputs) && traffic.supported_outputs.length
                ? traffic.supported_outputs[0]
                : 'Continuous Volume (Bytes/min)'
            }
            modelFile={traffic?.model_file}
          />
        </div>
      </section>

      {/* SECTION A: BINARY CLASSIFICATION MODEL */}
      <section aria-labelledby="section-binary-heading" className="soc-panel rounded-xl p-5 space-y-5">
        <div className="flex flex-col gap-2 border-b border-slate-800/80 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-500/25 bg-sky-500/10 text-sky-400">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <h2 id="section-binary-heading" className="text-base font-semibold text-white">
                A. Binary Classification Model (BENIGN vs ATTACK)
              </h2>
              <p className="text-xs text-slate-400">
                {binary?.model_name || 'Not available'} &middot; Dataset:{' '}
                <span className="text-slate-300">{binary?.evaluation_dataset || 'Not available'}</span>
              </p>
            </div>
          </div>
          <span className="self-start rounded-md border border-sky-500/25 bg-sky-500/10 px-2.5 py-1 font-mono text-[11px] text-sky-300">
            Classification Metrics
          </span>
        </div>

        {/* Binary Metrics Grid */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="soc-subpanel rounded-lg p-3.5">
            <p className="text-[11px] font-medium text-slate-400">Binary Accuracy</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-white tabular-nums">
              {fmtPct(binary?.accuracy)}
            </p>
            <p className="mt-0.5 text-[10px] text-slate-500">All held-out test flows</p>
          </div>
          <div className="soc-subpanel rounded-lg p-3.5">
            <p className="text-[11px] font-medium text-slate-400">Precision (ATTACK)</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-cyan-300 tabular-nums">
              {fmtPct(binary?.precision)}
            </p>
            <p className="mt-0.5 text-[10px] text-slate-500">TP / (TP + FP)</p>
          </div>
          <div className="soc-subpanel rounded-lg p-3.5">
            <p className="text-[11px] font-medium text-slate-400">Recall (ATTACK)</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
              {fmtPct(binary?.recall)}
            </p>
            <p className="mt-0.5 text-[10px] text-slate-500">TP / (TP + FN)</p>
          </div>
          <div className="soc-subpanel rounded-lg p-3.5">
            <p className="text-[11px] font-medium text-slate-400">F1-Score (ATTACK)</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-sky-300 tabular-nums">
              {fmtPct(binary?.f1_score)}
            </p>
            <p className="mt-0.5 text-[10px] text-slate-500">Harmonic mean of P & R</p>
          </div>
        </div>

        {/* Binary Confusion Matrix + Benchmark Comparison */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-300">
              Binary Confusion Matrix Heatmap
            </h3>
            <BinaryConfusionMatrix confusionMatrix={binary?.confusion_matrix} />
          </div>

          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Baseline Comparison (model_metadata.json)
            </h3>
            {binary?.comparison_models && Object.keys(binary.comparison_models).length > 0 ? (
              <div className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 bg-[#080e1a] text-[10px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-3 py-2.5 font-medium">Model</th>
                      <th className="px-3 py-2.5 font-medium">Acc</th>
                      <th className="px-3 py-2.5 font-medium">Recall</th>
                      <th className="px-3 py-2.5 font-medium">F1</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {Object.entries(binary.comparison_models).map(([name, entry]) => {
                      const m = entry.metrics || {};
                      const isActive = name === 'Gradient Boosting';
                      return (
                        <tr key={name} className={isActive ? 'bg-sky-500/5' : ''}>
                          <td className="px-3 py-2.5 font-medium text-white">
                            {name}
                            {isActive && (
                              <span className="ml-1.5 rounded border border-cyan-500/30 bg-cyan-500/10 px-1 py-0.5 text-[9px] text-cyan-300">
                                Active
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-slate-200 tabular-nums">
                            {fmtPct(m.accuracy)}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-emerald-400 tabular-nums">
                            {fmtPct(m.attack_recall ?? m.recall)}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-cyan-300 tabular-nums">
                            {fmtPct(m.attack_f1 ?? m.f1)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-800 p-4 text-xs text-slate-400">
                Comparison benchmarks: Not available
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION B: MULTICLASS CLASSIFICATION MODEL */}
      <section aria-labelledby="section-multiclass-heading" className="soc-panel rounded-xl p-5 space-y-5">
        <div className="flex flex-col gap-2 border-b border-slate-800/80 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan-500/25 bg-cyan-500/10 text-cyan-400">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <h2 id="section-multiclass-heading" className="text-base font-semibold text-white">
                B. Multiclass Classification Model ({multiclass?.supported_classes?.length || 0} Categories)
              </h2>
              <p className="text-xs text-slate-400">
                {multiclass?.model_name || 'Not available'} &middot; Dataset:{' '}
                <span className="text-slate-300">
                  {multiclass?.evaluation_dataset || 'Not available'}
                </span>
              </p>
            </div>
          </div>
          <span className="self-start rounded-md border border-cyan-500/25 bg-cyan-500/10 px-2.5 py-1 font-mono text-[11px] text-cyan-300">
            Multiclass Metrics
          </span>
        </div>

        {/* Multiclass Overall & Weighted KPIs */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="soc-subpanel rounded-lg p-3.5">
            <p className="text-[11px] font-medium text-slate-400">Overall Accuracy</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-white tabular-nums">
              {fmtPct(multiclass?.accuracy)}
            </p>
            <p className="mt-0.5 font-mono text-[10px] text-slate-500 tabular-nums">
              {fmtInt(multiclass?.test_samples)} test flows
            </p>
          </div>
          <div className="soc-subpanel rounded-lg p-3.5">
            <p className="text-[11px] font-medium text-slate-400">Weighted Precision</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-cyan-300 tabular-nums">
              {fmtPct(multiclass?.weighted_precision)}
            </p>
            <p className="mt-0.5 text-[10px] text-slate-500">
              Macro: {fmtPct(multiclass?.macro_precision)}
            </p>
          </div>
          <div className="soc-subpanel rounded-lg p-3.5">
            <p className="text-[11px] font-medium text-slate-400">Weighted Recall</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
              {fmtPct(multiclass?.weighted_recall)}
            </p>
            <p className="mt-0.5 text-[10px] text-slate-500">
              Macro: {fmtPct(multiclass?.macro_recall)}
            </p>
          </div>
          <div className="soc-subpanel rounded-lg p-3.5">
            <p className="text-[11px] font-medium text-slate-400">Weighted F1-Score</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-sky-300 tabular-nums">
              {fmtPct(multiclass?.weighted_f1)}
            </p>
            <p className="mt-0.5 text-[10px] text-slate-500">
              Macro: {fmtPct(multiclass?.macro_f1)}
            </p>
          </div>
        </div>

        {/* Supported Classes from Label Encoder */}
        <div className="rounded-xl border border-slate-800/80 bg-[#080e1a] p-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-200">
              Supported Categories from Label Encoder ({multiclass?.supported_classes?.length || 0})
            </h3>
            <span className="font-mono text-[10px] text-slate-400">label_encoder.joblib</span>
          </div>
          {Array.isArray(multiclass?.supported_classes) && multiclass.supported_classes.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {multiclass.supported_classes.map((cls, idx) => (
                <span
                  key={cls}
                  className={`rounded-md border px-2 py-0.5 font-mono text-[11px] ${
                    cls === 'BENIGN'
                      ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
                      : 'border-slate-700/80 bg-slate-900 text-slate-200'
                  }`}
                >
                  <span className="text-slate-500 mr-1">{idx}:</span>
                  {cls}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400">Not available</p>
          )}
        </div>

        {/* Per-Class Performance Table */}
        <div className="space-y-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white">Per-Class Evaluation Metrics</h3>
              <p className="text-xs text-slate-400">
                Classes with recall below <strong className="text-amber-300">80.00%</strong> are highlighted ({lowRecallCount}{' '}
                {lowRecallCount === 1 ? 'class' : 'classes'}) to expose minority-class weaknesses.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={classSearch}
                  onChange={(e) => setClassSearch(e.target.value)}
                  placeholder="Filter class..."
                  aria-label="Filter attack categories"
                  className="soc-input w-44 pl-8"
                />
              </div>

              <button
                type="button"
                onClick={() => setShowLowRecallOnly((p) => !p)}
                className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                  showLowRecallOnly
                    ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                    : 'border-slate-700/80 bg-slate-900/90 text-slate-300 hover:bg-slate-800'
                }`}
              >
                Low Recall (&lt;80%) Only
              </button>

              <div className="flex items-center gap-1.5">
                <ArrowUpDown className="h-3.5 w-3.5 text-slate-500" />
                <select
                  value={classSort}
                  onChange={(e) => setClassSort(e.target.value)}
                  aria-label="Sort per-class table"
                  className="soc-input"
                >
                  <option value="encoder">Encoder Order</option>
                  <option value="recall_asc">Recall (Lowest First)</option>
                  <option value="f1_asc">F1-Score (Lowest First)</option>
                  <option value="support_desc">Support (Highest First)</option>
                </select>
              </div>
            </div>
          </div>

          {perClassRows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 bg-[#080e1a] p-6 text-center text-xs text-slate-400">
              {Array.isArray(multiclass?.per_class) && multiclass.per_class.length > 0
                ? 'No attack categories match the current filter.'
                : 'Per-class evaluation table: Not available'}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 bg-[#080e1a] text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Attack Category</th>
                    <th className="px-4 py-3 font-medium">Precision</th>
                    <th className="px-4 py-3 font-medium">Recall</th>
                    <th className="px-4 py-3 font-medium">F1-score</th>
                    <th className="px-4 py-3 font-medium">Support</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {perClassRows.map((row) => {
                    const isLowRecall = row.recall < LOW_RECALL_THRESHOLD;
                    return (
                      <tr
                        key={row.label}
                        className={
                          isLowRecall
                            ? 'bg-amber-500/10 hover:bg-amber-500/15'
                            : 'hover:bg-slate-900/50'
                        }
                      >
                        <td className="px-4 py-2.5 font-medium text-white">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`h-2 w-2 rounded-full ${
                                row.label === 'BENIGN'
                                  ? 'bg-emerald-500'
                                  : isLowRecall
                                  ? 'bg-amber-400'
                                  : 'bg-sky-400'
                              }`}
                            />
                            <span>{row.label}</span>
                            {isLowRecall && (
                              <span className="inline-flex items-center gap-1 rounded border border-amber-500/35 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                                <AlertTriangle className="h-2.5 w-2.5" />
                                Low Recall
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-slate-200 tabular-nums">
                          {fmtPct(row.precision)}
                        </td>
                        <td
                          className={`px-4 py-2.5 font-mono font-semibold tabular-nums ${
                            isLowRecall ? 'text-amber-300' : 'text-emerald-400'
                          }`}
                        >
                          {fmtPct(row.recall)}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-cyan-300 tabular-nums">
                          {fmtPct(row.f1_score)}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-slate-300 tabular-nums">
                          {fmtInt(row.support)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Multiclass Confusion Matrix Heatmap */}
        <div className="space-y-3 pt-2">
          <h3 className="text-sm font-semibold text-white">
            Multiclass Confusion Matrix Heatmap (15 &times; 15)
          </h3>
          <MulticlassConfusionMatrix confusionMatrix={multiclass?.confusion_matrix} />
        </div>
      </section>

      {/* SECTION C: TRAFFIC PREDICTION MODEL (REGRESSION) */}
      <section aria-labelledby="section-traffic-heading" className="soc-panel rounded-xl p-5 space-y-5">
        <div className="flex flex-col gap-2 border-b border-slate-800/80 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-teal-500/25 bg-teal-500/10 text-teal-400">
              <Radio className="h-4 w-4" />
            </div>
            <div>
              <h2 id="section-traffic-heading" className="text-base font-semibold text-white">
                C. Traffic Prediction Model (Time-Series Regression)
              </h2>
              <p className="text-xs text-slate-400">
                {traffic?.model_name || 'Not available'} &middot; Dataset:{' '}
                <span className="text-slate-300">
                  {traffic?.evaluation_dataset || 'Not available'}
                </span>
              </p>
            </div>
          </div>
          <span className="self-start rounded-md border border-teal-500/25 bg-teal-500/10 px-2.5 py-1 font-mono text-[11px] text-teal-300">
            Regression Metrics (Volume Forecast)
          </span>
        </div>

        {/* Explicit Classification vs Regression Distinction */}
        <div className="rounded-xl border border-teal-500/25 bg-teal-950/20 px-4 py-3 text-xs text-slate-300">
          <strong className="font-semibold text-white">Regression vs. Classification:</strong>{' '}
          The traffic forecaster predicts a continuous network bandwidth volume (bytes / MB for the next 1-minute interval) and is evaluated with error metrics (MAE, RMSE, R&sup2;), unlike the binary and multiclass cyber attack classifiers evaluated with accuracy, precision, recall, F1, and confusion matrices above.
        </div>

        {/* Regression Metrics */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="soc-subpanel rounded-lg p-4">
            <p className="text-[11px] font-medium text-slate-400">Mean Absolute Error (MAE)</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-white tabular-nums">
              {traffic?.mae_mb !== null && traffic?.mae_mb !== undefined
                ? `${traffic.mae_mb.toFixed(2)} MB`
                : 'Not available'}
            </p>
            <p className="mt-0.5 font-mono text-[10px] text-slate-500 tabular-nums">
              {traffic?.mae_bytes !== null && traffic?.mae_bytes !== undefined
                ? `${Math.round(traffic.mae_bytes).toLocaleString()} bytes`
                : 'Bytes: Not available'}
            </p>
          </div>

          <div className="soc-subpanel rounded-lg p-4">
            <p className="text-[11px] font-medium text-slate-400">Root Mean Squared Error (RMSE)</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-cyan-300 tabular-nums">
              {traffic?.rmse_mb !== null && traffic?.rmse_mb !== undefined
                ? `${traffic.rmse_mb.toFixed(2)} MB`
                : 'Not available'}
            </p>
            <p className="mt-0.5 font-mono text-[10px] text-slate-500 tabular-nums">
              {traffic?.rmse_bytes !== null && traffic?.rmse_bytes !== undefined
                ? `${Math.round(traffic.rmse_bytes).toLocaleString()} bytes`
                : 'Bytes: Not available'}
            </p>
          </div>

          <div className="soc-subpanel rounded-lg p-4">
            <p className="text-[11px] font-medium text-slate-400">R-Squared Score (R&sup2;)</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-teal-300 tabular-nums">
              {fmtNum(traffic?.r2_score, 4)}
            </p>
            <p className="mt-0.5 text-[10px] text-slate-500">
              Held-out 20% chronological split ({fmtInt(traffic?.test_samples)} intervals)
            </p>
          </div>
        </div>

        {/* Actual vs Predicted Traffic Chart */}
        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Actual vs. Predicted Traffic Volume (Held-Out Test Period)
              </h3>
              <p className="text-xs text-slate-400">
                1-minute aggregate network volume predictions vs. ground-truth test observations
              </p>
            </div>

            {trafficSeries.length > 0 && (
              <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#080e1a] p-0.5 text-[11px]">
                {[
                  { id: 'last150', label: 'Last 150' },
                  { id: 'first150', label: 'First 150' },
                  { id: 'all', label: `All ${traffic?.actual_vs_predicted?.length || ''}` },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTrafficWindow(opt.id)}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                      trafficWindow === opt.id
                        ? 'bg-sky-500/20 text-sky-300'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {trafficSeries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 bg-[#080e1a] p-6 text-center text-xs text-slate-400">
              Actual vs. predicted traffic chart: <span className="font-semibold text-slate-200">Not available</span>
            </div>
          ) : (
            <div className="h-80 rounded-xl border border-slate-800/80 bg-[#080e1a] p-3">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trafficSeries} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                  <XAxis
                    dataKey="shortTime"
                    stroke="#64748b"
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                    minTickGap={28}
                  />
                  <YAxis
                    stroke="#64748b"
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    unit=" MB"
                    width={66}
                  />
                  <Tooltip content={<RegressionTooltip />} />
                  <Legend wrapperStyle={{ fontSize: '11px', color: '#94a3b8' }} />
                  <Line
                    type="monotone"
                    dataKey="actual_mb"
                    name="Actual Traffic (MB/min)"
                    stroke="#14b8a6"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="predicted_mb"
                    name="Predicted Traffic (MB/min)"
                    stroke="#38bdf8"
                    strokeWidth={1.8}
                    strokeDasharray="4 4"
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Regression Model Comparison Table */}
        {traffic?.comparison_models && Object.keys(traffic.comparison_models).length > 0 && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 pt-2">
            <div className="overflow-x-auto rounded-xl border border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 bg-[#080e1a] text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-3.5 py-2.5 font-medium">Regressor / Baseline</th>
                    <th className="px-3.5 py-2.5 font-medium">MAE (MB)</th>
                    <th className="px-3.5 py-2.5 font-medium">RMSE (MB)</th>
                    <th className="px-3.5 py-2.5 font-medium">R&sup2;</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {Object.entries(traffic.comparison_models).map(([name, m]) => {
                    const isActive = name === traffic.model_name;
                    return (
                      <tr key={name} className={isActive ? 'bg-sky-500/5' : ''}>
                        <td className="px-3.5 py-2.5 font-medium text-white">
                          {name}
                          {isActive && (
                            <span className="ml-2 rounded border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] text-cyan-300">
                              Active
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-slate-300 tabular-nums">
                          {(m.MAE / 1e6).toFixed(2)}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-slate-300 tabular-nums">
                          {(m.RMSE / 1e6).toFixed(2)}
                        </td>
                        <td
                          className={`px-3.5 py-2.5 font-mono font-semibold tabular-nums ${
                            m.R2 > 0 ? 'text-teal-300' : 'text-rose-400'
                          }`}
                        >
                          {m.R2.toFixed(4)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="h-44 rounded-xl border border-slate-800/80 bg-[#080e1a] p-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={Object.entries(traffic.comparison_models).map(([name, m]) => ({
                    name,
                    mae_mb: Number((m.MAE / 1e6).toFixed(2)),
                    rmse_mb: Number((m.RMSE / 1e6).toFixed(2)),
                  }))}
                  margin={{ top: 6, right: 8, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                  <XAxis dataKey="name" stroke="#64748b" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                  <YAxis stroke="#64748b" tick={{ fontSize: 10, fill: '#94a3b8' }} unit=" MB" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#080e1a',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '11px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', color: '#94a3b8' }} />
                  <Bar dataKey="mae_mb" name="MAE (MB)" fill="#14b8a6" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="rmse_mb" name="RMSE (MB)" fill="#0ea5e9" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </section>

      {/* Retained Classification Feature Inventory */}
      {modelsInfo?.feature_names && (
        <section className="soc-panel rounded-xl p-5">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <Database className="h-4 w-4 text-sky-400" />
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Retained Classification Feature Schema ({modelsInfo.feature_count})
                </h2>
                <p className="text-xs text-slate-400">
                  Exact ordered feature vector required by Level 1 & Level 2 classifiers
                </p>
              </div>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={featureQuery}
                onChange={(e) => setFeatureQuery(e.target.value)}
                placeholder="Filter features..."
                aria-label="Filter retained features"
                className="soc-input w-full pl-8 sm:w-52"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {filteredFeatures.map((feat, idx) => (
              <div
                key={feat}
                title={feat}
                className="truncate rounded-lg border border-slate-800/90 bg-[#080e1a] px-2.5 py-2 font-mono text-[11px] text-slate-300"
              >
                <span className="mr-1 text-slate-500">{idx + 1}.</span>
                {feat}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
