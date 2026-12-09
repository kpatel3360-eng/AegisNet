import React, { useMemo, useState } from 'react';
import {
  Radio,
  TrendingUp,
  TrendingDown,
  Clock,
  Info,
  RefreshCw,
  Cpu,
  ArrowRightLeft,
} from 'lucide-react';
import {
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  BarChart,
  Bar,
} from 'recharts';
import { fetchTrafficPredict } from '../services/api';
import { EmptyState, ErrorBanner, SectionHeader } from '../components/ui/StateViews';

const formatTimeShort = (ts) => {
  if (!ts) return '';
  const parts = String(ts).split(' ');
  const t = parts[1] || parts[0];
  return t.slice(0, 5);
};

const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="rounded-lg border border-slate-700/80 bg-[#080e1a]/95 px-3 py-2 text-xs shadow-xl">
      {label && <p className="mb-1 font-mono text-[11px] text-slate-400">{label}</p>}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-300">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color || entry.fill || '#38bdf8' }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-semibold text-white tabular-nums">
              {typeof entry.value === 'number' ? entry.value.toLocaleString() : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const TrafficPrediction = ({ data, onTrafficRefreshed, onNotify }) => {
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState(null);
  const [showFlowOverlay, setShowFlowOverlay] = useState(false);

  const traffic = data?.traffic;

  const handleRefreshForecast = async () => {
    setRefreshing(true);
    setRefreshError(null);
    try {
      const updated = await fetchTrafficPredict();
      if (onTrafficRefreshed) {
        onTrafficRefreshed(updated);
      }
    } catch (err) {
      const msg = err.message || 'Failed to refresh traffic forecast.';
      setRefreshError(msg);
      if (onNotify) {
        onNotify({ type: 'error', title: 'Forecast Refresh Failed', message: msg });
      }
    } finally {
      setRefreshing(false);
    }
  };

  const { chartSeries, deltaMb } = useMemo(() => {
    const history = Array.isArray(traffic?.history) ? traffic.history : [];
    const points = history.map((pt, idx) => ({
      timestamp: pt.timestamp,
      shortTime: formatTimeShort(pt.timestamp),
      actual_mb: Number(Number(pt.total_mb).toFixed(2)),
      flow_count: pt.flow_count,
      total_packets: pt.total_packets,
      attack_percentage: Number(Number(pt.attack_percentage).toFixed(2)),
      forecast_mb:
        idx === history.length - 1 && pt.timestamp === traffic?.current_timestamp
          ? Number(Number(pt.total_mb).toFixed(2))
          : null,
    }));

    if (traffic?.next_timestamp && traffic?.predicted_traffic_mb !== undefined) {
      const last = points[points.length - 1];
      if (!last || last.timestamp !== traffic.current_timestamp) {
        points.push({
          timestamp: traffic.current_timestamp,
          shortTime: formatTimeShort(traffic.current_timestamp),
          actual_mb: traffic.current_traffic_mb,
          forecast_mb: traffic.current_traffic_mb,
        });
      }
      points.push({
        timestamp: traffic.next_timestamp,
        shortTime: `${formatTimeShort(traffic.next_timestamp)} (Pred)`,
        actual_mb: null,
        forecast_mb: traffic.predicted_traffic_mb,
      });
    }

    const diff =
      traffic?.predicted_traffic_mb !== undefined && traffic?.current_traffic_mb !== undefined
        ? Number((traffic.predicted_traffic_mb - traffic.current_traffic_mb).toFixed(2))
        : null;

    return { chartSeries: points, deltaMb: diff };
  }, [traffic]);

  if (!traffic) {
    return (
      <div className="soc-page-enter">
        <EmptyState
          icon={Radio}
          title="Traffic Forecasting Unavailable"
          description="No time-series forecast data was returned from /api/traffic/predict."
        />
      </div>
    );
  }

  const meta = traffic.metadata || {};
  const evalMetrics = meta.evaluation_metrics || {};
  const changeLabel = traffic.display_change
    ? traffic.display_change
    : traffic.percentage_change !== null &&
      traffic.percentage_change !== undefined &&
      isFinite(traffic.percentage_change)
    ? `${traffic.percentage_change > 0 ? '+' : ''}${traffic.percentage_change}%`
    : 'N/A';

  const isPositiveDelta = deltaMb !== null ? deltaMb >= 0 : true;

  return (
    <div className="soc-page-enter space-y-6">
      {/* Header */}
      <SectionHeader
        icon={Radio}
        title="Network Traffic Volume Prediction"
        subtitle="Time-series regression forecasting aggregate 1-minute network throughput (MB/min)"
        badge={
          <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[11px] font-medium text-cyan-300">
            {meta.aggregation_interval || '1 minute'} Horizon
          </span>
        }
        action={
          <button
            type="button"
            onClick={handleRefreshForecast}
            disabled={refreshing}
            className="soc-btn-secondary"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Refreshing...' : 'Refresh Forecast'}
          </button>
        }
      />

      {refreshError && (
        <ErrorBanner
          title="Unable to Refresh Traffic Forecast"
          message={refreshError}
          onRetry={handleRefreshForecast}
        />
      )}

      {/* Explicit Scope & Domain Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-cyan-500/30 bg-cyan-950/20 px-4 py-3 text-xs text-cyan-100">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
        <p className="leading-relaxed">
          <strong className="font-semibold text-white">Forecast Scope Notice:</strong> This module predicts{' '}
          <strong className="text-cyan-300">aggregate network traffic volume (Bytes / MB per minute)</strong>{' '}
          to support bandwidth and capacity planning.{' '}
          <strong className="text-white">It does not predict whether a cyber attack will occur</strong> — cyber attack detection is handled separately by the Level 1 & Level 2 classification models.
        </p>
      </div>

      {/* Actual vs Predicted Comparison KPI Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Actual Volume */}
        <div className="soc-panel rounded-xl p-5">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Actual Current Volume</span>
            <Clock className="h-4 w-4 text-slate-500" />
          </div>
          <div className="mt-3">
            <p className="font-mono text-3xl font-semibold text-white tabular-nums">
              {traffic.current_traffic_mb}{' '}
              <span className="text-sm font-normal text-slate-400">MB/min</span>
            </p>
            <p className="mt-1.5 font-mono text-[11px] text-slate-400 tabular-nums">
              {Number(traffic.current_traffic_bytes || 0).toLocaleString()} bytes
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Interval: <span className="font-mono text-slate-300">{traffic.current_timestamp}</span>
            </p>
          </div>
        </div>

        {/* Predicted Next-Minute Volume */}
        <div className="soc-panel rounded-xl border-cyan-500/30 p-5">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Predicted Next-Minute Volume</span>
            <Radio className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-3">
            <p className="font-mono text-3xl font-semibold text-cyan-300 tabular-nums">
              {traffic.predicted_traffic_mb}{' '}
              <span className="text-sm font-normal text-slate-400">MB/min</span>
            </p>
            <p className="mt-1.5 font-mono text-[11px] text-slate-400 tabular-nums">
              {Math.round(traffic.predicted_traffic_bytes || 0).toLocaleString()} bytes
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Target: <span className="font-mono text-cyan-200">{traffic.next_timestamp}</span>
            </p>
          </div>
        </div>

        {/* Actual vs Predicted Comparison Delta */}
        <div className="soc-panel rounded-xl p-5">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Actual vs Predicted Delta</span>
            {isPositiveDelta ? (
              <TrendingUp className="h-4 w-4 text-teal-400" />
            ) : (
              <TrendingDown className="h-4 w-4 text-amber-400" />
            )}
          </div>
          <div className="mt-3">
            <div className="flex items-baseline gap-2.5">
              <p
                className={`font-mono text-3xl font-semibold tabular-nums ${
                  changeLabel === 'N/A'
                    ? 'text-cyan-300'
                    : isPositiveDelta
                    ? 'text-teal-300'
                    : 'text-amber-300'
                }`}
              >
                {changeLabel}
              </p>
              <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] font-medium uppercase text-slate-300">
                {traffic.trend}
              </span>
            </div>
            <p className="mt-1.5 font-mono text-[11px] text-slate-400 tabular-nums">
              Volume delta: {deltaMb !== null ? `${deltaMb > 0 ? '+' : ''}${deltaMb} MB/min` : '—'}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Compares next-min prediction to latest observed interval
            </p>
          </div>
        </div>
      </div>

      {/* Historical Traffic Trend & Forecast Chart */}
      <div className="soc-panel rounded-xl p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Historical Traffic Trend & 1-Minute Forecast
            </h2>
            <p className="text-xs text-slate-400">
              Last {traffic.history?.length || 0} observed 1-minute intervals with next-minute predicted volume
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFlowOverlay((prev) => !prev)}
              className="soc-btn-secondary"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              {showFlowOverlay ? 'Hide Flow Count' : 'Overlay Flow Count'}
            </button>
          </div>
        </div>

        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartSeries} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="actualTrafficFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.24} />
                  <stop offset="95%" stopColor="#14b8a6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
              <XAxis
                dataKey="shortTime"
                stroke="#64748b"
                tick={{ fontSize: 10, fill: '#94a3b8' }}
                minTickGap={22}
              />
              <YAxis
                yAxisId="left"
                stroke="#64748b"
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                unit=" MB"
                width={66}
              />
              {showFlowOverlay && (
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  stroke="#64748b"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  width={56}
                />
              )}
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: '11px', color: '#94a3b8' }} />
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="actual_mb"
                name="Actual Traffic (MB/min)"
                stroke="#14b8a6"
                strokeWidth={2}
                fill="url(#actualTrafficFill)"
                connectNulls={false}
              />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="forecast_mb"
                name="Predicted Next-Min (MB/min)"
                stroke="#38bdf8"
                strokeWidth={2.5}
                strokeDasharray="5 5"
                dot={{ r: 4.5, fill: '#38bdf8', stroke: '#060b14', strokeWidth: 1.5 }}
                connectNulls
              />
              {showFlowOverlay && (
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="flow_count"
                  name="Flow Count"
                  stroke="#64748b"
                  strokeWidth={1.5}
                  dot={false}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <p className="mt-3 border-t border-slate-800/80 pt-3 text-[11px] text-slate-400">
          Note: The backend API provides historical observed intervals and a live 1-step-ahead forecast for{' '}
          <span className="font-mono text-slate-300">{traffic.next_timestamp}</span>. Backtested per-interval predicted series are not emitted by <code className="font-mono text-slate-300">/api/traffic/predict</code>; aggregate holdout evaluation metrics are shown below.
        </p>
      </div>

      {/* Forecast Model Information & Holdout Evaluation */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Model Specs */}
        <div className="soc-panel rounded-xl p-5">
          <div className="mb-4 flex items-center gap-2.5">
            <Cpu className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-white">Forecast Model Information</h2>
          </div>

          <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
            <div className="soc-subpanel rounded-lg p-3">
              <dt className="text-[11px] text-slate-400">Deployed Regressor</dt>
              <dd className="mt-1 font-medium text-white">{meta.model_name || 'Random Forest'}</dd>
            </div>
            <div className="soc-subpanel rounded-lg p-3">
              <dt className="text-[11px] text-slate-400">Aggregation Interval</dt>
              <dd className="mt-1 font-mono text-cyan-300">
                {meta.aggregation_interval || '1 minute'}
              </dd>
            </div>
            <div className="soc-subpanel rounded-lg p-3 sm:col-span-2">
              <dt className="text-[11px] text-slate-400">Target Definition</dt>
              <dd className="mt-1 font-mono text-[11px] text-slate-200">
                {meta.target_definition || 'Total_Bytes shifted by -1 (next 1-minute network traffic volume)'}
              </dd>
            </div>
            <div className="soc-subpanel rounded-lg p-3">
              <dt className="text-[11px] text-slate-400">Train / Test Observations</dt>
              <dd className="mt-1 font-mono text-white tabular-nums">
                {meta.train_observations?.toLocaleString() || '—'} /{' '}
                {meta.test_observations?.toLocaleString() || '—'}
              </dd>
            </div>
            <div className="soc-subpanel rounded-lg p-3">
              <dt className="text-[11px] text-slate-400">Engineered Features</dt>
              <dd className="mt-1 font-mono text-white tabular-nums">
                {meta.feature_count || meta.feature_names?.length || 16} time-series features
              </dd>
            </div>
          </dl>

          {Array.isArray(meta.feature_names) && meta.feature_names.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-[11px] font-medium text-slate-400">Model Input Features</p>
              <div className="flex flex-wrap gap-1.5">
                {meta.feature_names.map((f) => (
                  <span
                    key={f}
                    className="rounded border border-slate-800 bg-[#080e1a] px-2 py-0.5 font-mono text-[10px] text-slate-300"
                  >
                    {f}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Holdout Test Evaluation Comparison */}
        <div className="soc-panel rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-white">
              Model Benchmark Comparison (Test Split)
            </h2>
            <p className="text-xs text-slate-400">
              Empirical evaluation metrics from <code className="font-mono text-slate-300">traffic_prediction_metadata.json</code>
            </p>
          </div>

          {Object.keys(evalMetrics).length === 0 ? (
            <EmptyState
              compact
              icon={Cpu}
              title="No Evaluation Metrics Available"
              description="Metadata metrics were not included in the backend response."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 bg-[#080e1a] text-[11px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-3 py-2.5 font-medium">Model</th>
                      <th className="px-3 py-2.5 font-medium">MAE (MB)</th>
                      <th className="px-3 py-2.5 font-medium">RMSE (MB)</th>
                      <th className="px-3 py-2.5 font-medium">R² Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {Object.entries(evalMetrics).map(([name, m]) => {
                      const isDeployed = name === meta.model_name;
                      return (
                        <tr
                          key={name}
                          className={isDeployed ? 'bg-sky-500/5' : 'hover:bg-slate-900/40'}
                        >
                          <td className="px-3 py-2.5 font-medium text-white">
                            <div className="flex items-center gap-2">
                              <span>{name}</span>
                              {isDeployed && (
                                <span className="rounded border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] text-cyan-300">
                                  Active
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 font-mono text-slate-300 tabular-nums">
                            {(m.MAE / 1e6).toFixed(2)}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-slate-300 tabular-nums">
                            {(m.RMSE / 1e6).toFixed(2)}
                          </td>
                          <td
                            className={`px-3 py-2.5 font-mono font-semibold tabular-nums ${
                              m.R2 > 0 ? 'text-cyan-300' : 'text-rose-400'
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

              <div className="mt-4 h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={Object.entries(evalMetrics).map(([name, m]) => ({
                      name,
                      rmse_mb: Number((m.RMSE / 1e6).toFixed(2)),
                      mae_mb: Number((m.MAE / 1e6).toFixed(2)),
                    }))}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                    <XAxis dataKey="name" stroke="#64748b" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                    <YAxis stroke="#64748b" tick={{ fontSize: 10, fill: '#94a3b8' }} unit=" MB" />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: '11px', color: '#94a3b8' }} />
                    <Bar dataKey="mae_mb" name="MAE (MB)" fill="#14b8a6" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="rmse_mb" name="RMSE (MB)" fill="#0ea5e9" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
