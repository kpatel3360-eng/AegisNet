import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Cpu,
  FileSpreadsheet,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Activity,
  AlertTriangle,
  Loader2,
  X,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { deleteHistoryRecord, fetchHistoryDetail } from '../services/api';
import { DownloadReportButton } from '../components/DownloadReportButton';
import {
  EmptyState,
  ErrorBanner,
  RiskBadge,
  SectionHeader,
  SkeletonBlock,
} from '../components/ui/StateViews';

const formatDateTime = (iso) => {
  if (!iso) return 'Not available';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString();
};

export const AnalysisDetail = ({ onNotify }) => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchHistoryDetail(id);
      setRecord(res);
    } catch (err) {
      setError(err.message || `Failed to load analysis #${id}.`);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteHistoryRecord(id);
      if (onNotify) {
        onNotify({
          type: 'success',
          title: 'Analysis Deleted',
          message: `Removed analysis #${id} (${record?.filename || ''}) from history.`,
        });
      }
      navigate('/history');
    } catch (err) {
      setConfirmOpen(false);
      if (onNotify) {
        onNotify({
          type: 'error',
          title: 'Delete Failed',
          message: err.message || 'Could not delete record.',
        });
      }
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="soc-panel rounded-xl p-5 space-y-2">
          <SkeletonBlock className="h-5 w-60" />
          <SkeletonBlock className="h-3.5 w-80 max-w-full" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="soc-panel rounded-xl p-4 space-y-2">
              <SkeletonBlock className="h-3 w-24" />
              <SkeletonBlock className="h-7 w-20" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error || !record) {
    return (
      <div className="soc-page-enter space-y-4">
        <Link
          to="/history"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-400 hover:text-sky-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Analysis History
        </Link>
        <ErrorBanner
          title="Analysis Record Unavailable"
          message={error || 'The requested analysis record could not be found.'}
          onRetry={loadDetail}
        />
      </div>
    );
  }

  const attackDist = Array.isArray(record.attack_distribution) ? record.attack_distribution : [];
  const maliciousCategories = attackDist.filter((d) => d.label !== 'BENIGN');
  const detections = Array.isArray(record.recent_detections) ? record.recent_detections : [];
  const forecastDetails = record.traffic_forecast_details;
  const modelInfo = record.model_info || {};

  const benignPct =
    record.total_flows > 0
      ? ((record.benign_flows / record.total_flows) * 100).toFixed(2)
      : '0.00';

  return (
    <div className="soc-page-enter space-y-6">
      <div className="flex items-center justify-between">
        <Link
          to="/history"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-400 hover:text-sky-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Analysis History
        </Link>
      </div>

      <SectionHeader
        icon={FileSpreadsheet}
        title={`Analysis #${record.id} — ${record.filename}`}
        subtitle={`Stored historical snapshot recorded on ${formatDateTime(record.analysis_date)} (loaded from SQLite without re-running ML inference)`}
        badge={
          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium uppercase text-emerald-300">
            <CheckCircle2 className="h-3 w-3" />
            {record.analysis_status}
          </span>
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <DownloadReportButton
              analysisId={record.id}
              filenameHint={record.filename}
              onNotify={onNotify}
            />
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Record
            </button>
          </div>
        }
      />

      {/* Core Stored KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="soc-panel rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Total Network Flows</span>
            <Activity className="h-4 w-4 text-sky-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
            {record.total_flows.toLocaleString()}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Evaluated CSV flow records</p>
        </div>

        <div className="soc-panel rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Benign Flows</span>
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
            {record.benign_flows.toLocaleString()}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 tabular-nums">{benignPct}% of total</p>
        </div>

        <div className="soc-panel rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Attack Flows</span>
            <ShieldAlert className="h-4 w-4 text-rose-400" />
          </div>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              record.attack_flows > 0 ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {record.attack_flows.toLocaleString()}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Top:{' '}
            <span className="text-slate-200">
              {record.attack_flows > 0 && record.most_common_attack !== 'BENIGN'
                ? record.most_common_attack
                : 'None (BENIGN)'}
            </span>
          </p>
        </div>

        <div className="soc-panel rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Threat Percentage</span>
            <Calendar className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 flex items-center gap-2">
            <p className="font-mono text-2xl font-semibold text-white tabular-nums">
              {record.threat_percentage}%
            </p>
            {record.risk_level && <RiskBadge level={record.risk_level} />}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">Stored threat rate at analysis time</p>
        </div>
      </div>

      {/* Attack Category Distribution + Traffic Forecast & Model Metadata */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Attack Category Distribution */}
        <div className="soc-panel rounded-xl p-5 lg:col-span-2 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Attack Category Distribution</h2>
            <p className="text-xs text-slate-400">
              Stored Level 2 multiclass breakdown for {record.filename}
            </p>
          </div>

          {maliciousCategories.length === 0 ? (
            <EmptyState
              compact
              icon={ShieldCheck}
              title="Zero Attack Categories Recorded"
              description="All network flows in this analysis were classified as BENIGN."
            />
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={maliciousCategories} margin={{ top: 8, right: 12, left: 0, bottom: 12 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                  <XAxis
                    dataKey="label"
                    stroke="#64748b"
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                  />
                  <YAxis stroke="#64748b" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#080e1a',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" name="Flows" fill="#0ea5e9" radius={[4, 4, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {attackDist.length > 0 && (
            <div className="overflow-x-auto border-t border-slate-800/80 pt-3">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 bg-[#080e1a] text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-3 py-2 font-medium">Category</th>
                    <th className="px-3 py-2 font-medium">Count</th>
                    <th className="px-3 py-2 font-medium">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {attackDist.map((item) => (
                    <tr key={item.label}>
                      <td className="px-3 py-2 font-medium text-white">{item.label}</td>
                      <td className="px-3 py-2 font-mono text-slate-200 tabular-nums">
                        {item.count.toLocaleString()}
                      </td>
                      <td className="px-3 py-2 font-mono text-cyan-300 tabular-nums">
                        {item.percentage}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Traffic Forecast & Model Info Snapshot */}
        <div className="space-y-5">
          {/* Traffic Forecast */}
          <div className="soc-panel rounded-xl p-5">
            <div className="mb-3 flex items-center gap-2">
              <Radio className="h-4 w-4 text-cyan-400" />
              <h2 className="text-sm font-semibold text-white">Traffic Forecast Snapshot</h2>
            </div>

            {record.traffic_forecast !== null && record.traffic_forecast !== undefined ? (
              <div className="space-y-2.5 text-xs">
                <div className="soc-subpanel rounded-lg p-3">
                  <p className="text-[11px] text-slate-400">Predicted Next-Min Traffic</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-cyan-300 tabular-nums">
                    {record.traffic_forecast} MB/min
                  </p>
                </div>
                {forecastDetails && (
                  <dl className="space-y-1.5 text-[11px]">
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-400">Observed Volume</dt>
                      <dd className="font-mono text-slate-200 tabular-nums">
                        {forecastDetails.current_traffic_mb ?? '—'} MB/min
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-400">Delta / Trend</dt>
                      <dd className="font-mono text-slate-200">
                        {forecastDetails.display_change || 'N/A'} ({forecastDetails.trend || '—'})
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-400">Target Interval</dt>
                      <dd className="font-mono text-slate-300">
                        {forecastDetails.next_timestamp || '—'}
                      </dd>
                    </div>
                  </dl>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-400">Not available</p>
            )}
          </div>

          {/* Model Info */}
          <div className="soc-panel rounded-xl p-5">
            <div className="mb-3 flex items-center gap-2">
              <Cpu className="h-4 w-4 text-sky-400" />
              <h2 className="text-sm font-semibold text-white">Models Used</h2>
            </div>
            <dl className="space-y-2.5 text-xs">
              <div className="soc-subpanel rounded-lg p-2.5">
                <dt className="text-[10px] uppercase tracking-wider text-slate-400">
                  Level 1 Binary Model
                </dt>
                <dd className="mt-0.5 font-medium text-white">
                  {record.binary_model_name || modelInfo.binary_model || 'Not available'}
                </dd>
              </div>
              <div className="soc-subpanel rounded-lg p-2.5">
                <dt className="text-[10px] uppercase tracking-wider text-slate-400">
                  Level 2 Multiclass Model
                </dt>
                <dd className="mt-0.5 font-medium text-white">
                  {record.multiclass_model_name || modelInfo.multiclass_model || 'Not available'}
                </dd>
              </div>
              {modelInfo.traffic_forecaster && (
                <div className="soc-subpanel rounded-lg p-2.5">
                  <dt className="text-[10px] uppercase tracking-wider text-slate-400">
                    Traffic Forecaster
                  </dt>
                  <dd className="mt-0.5 font-medium text-white">{modelInfo.traffic_forecaster}</dd>
                </div>
              )}
              {modelInfo.feature_count && (
                <div className="flex justify-between px-1 text-[11px] text-slate-400">
                  <span>Input Features</span>
                  <span className="font-mono text-slate-200">{modelInfo.feature_count}</span>
                </div>
              )}
            </dl>
          </div>
        </div>
      </div>

      {/* Stored Sample Predictions */}
      <div className="soc-panel rounded-xl p-5">
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-white">Stored Sample Flow Predictions</h2>
          <p className="text-xs text-slate-400">
            Top {detections.length} flow prediction summaries captured when this analysis completed
          </p>
        </div>

        {detections.length === 0 ? (
          <EmptyState
            compact
            icon={ShieldCheck}
            title="No Sample Predictions Stored"
            description="No individual flow prediction summaries were stored for this record."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-[#080e1a] text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Flow Index</th>
                  <th className="px-3.5 py-2.5 font-medium">Binary Output</th>
                  <th className="px-3.5 py-2.5 font-medium">Attack Category</th>
                  <th className="px-3.5 py-2.5 font-medium">Confidence</th>
                  <th className="px-3.5 py-2.5 font-medium">Derived Severity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {detections.map((det) => (
                  <tr key={det.id} className="hover:bg-slate-900/50">
                    <td className="px-3.5 py-2.5 font-mono text-slate-300 tabular-nums">
                      #{det.flow_index}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                          det.binary_prediction === 'BENIGN'
                            ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
                            : 'border-rose-500/25 bg-rose-500/10 text-rose-300'
                        }`}
                      >
                        {det.binary_prediction}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 font-medium text-white">{det.attack_type}</td>
                    <td className="px-3.5 py-2.5 font-mono text-cyan-300 tabular-nums">
                      {det.confidence}%
                    </td>
                    <td className="px-3.5 py-2.5">
                      <RiskBadge level={det.risk} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="soc-panel w-full max-w-md rounded-xl border-rose-500/30 p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-400">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">Delete Analysis #{record.id}?</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    This permanently deletes the saved history record for &ldquo;{record.filename}&rdquo;. Trained ML models and datasets are unaffected.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={deleting}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-5 flex items-center justify-end gap-2.5 border-t border-slate-800 pt-4">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={deleting}
                className="soc-btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
              >
                {deleting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Record
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

