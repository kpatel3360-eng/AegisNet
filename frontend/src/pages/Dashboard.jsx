import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ShieldAlert,
  AlertTriangle,
  Crosshair,
  Radio,
  UploadCloud,
  CheckCircle2,
  ArrowRight,
  RotateCcw,
  FileSpreadsheet,
  ShieldCheck,
  History,
  Eye,
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  AreaChart,
  Area,
  ComposedChart,
  Line,
  Legend,
} from 'recharts';
import { fetchHistory } from '../services/api';
import { DownloadReportButton } from '../components/DownloadReportButton';
import { EmptyState, RiskBadge, SectionHeader } from '../components/ui/StateViews';

const formatTimeShort = (ts) => {
  if (!ts) return '';
  const parts = String(ts).split(' ');
  const timePart = parts[1] || parts[0];
  return timePart.slice(0, 5);
};

const CustomTooltip = ({ active, payload, label }) => {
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

export const Dashboard = ({
  data,
  health,
  sessionMeta,
  historyRefreshKey,
  onOpenUpload,
  onResetDemo,
  onNotify,
}) => {
  const [recentHistory, setRecentHistory] = useState([]);

  useEffect(() => {
    let active = true;
    fetchHistory({ per_page: 5, sort_by: 'date_desc' })
      .then((res) => {
        if (active && Array.isArray(res?.items)) {
          setRecentHistory(res.items);
        }
      })
      .catch(() => {
        if (active) setRecentHistory([]);
      });
    return () => {
      active = false;
    };
  }, [historyRefreshKey]);

  if (!data) return null;

  const { cybersecurity, traffic } = data;
  const summary = cybersecurity?.summary || {};
  const attackDist = cybersecurity?.attack_distribution || [];
  const recentDetections = cybersecurity?.recent_detections || [];

  const totalFlows = summary.total_flows ?? 0;
  const benignFlows = summary.benign_flows ?? 0;
  const attackFlows = summary.attack_flows ?? 0;
  const attackPct = summary.attack_percentage ?? 0;
  const benignPct = totalFlows > 0 ? ((benignFlows / totalFlows) * 100).toFixed(2) : '0.00';

  const maliciousCategories = useMemo(
    () => attackDist.filter((d) => d.label !== 'BENIGN'),
    [attackDist]
  );

  const topAttackEntry = maliciousCategories[0] || null;
  const topAttackName =
    attackFlows > 0 && summary.most_common_attack && summary.most_common_attack !== 'BENIGN'
      ? summary.most_common_attack
      : 'None Detected';

  const pieData = [
    { name: 'Benign Flows', value: benignFlows, color: '#10b981' },
    { name: 'Attack Flows', value: attackFlows, color: '#f43f5e' },
  ];

  // Build traffic trend & 1-step forecast dataset strictly from backend data
  const { trendSeries, forecastSeries } = useMemo(() => {
    const history = Array.isArray(traffic?.history) ? traffic.history : [];
    const formattedHistory = history.map((pt) => ({
      timestamp: pt.timestamp,
      shortTime: formatTimeShort(pt.timestamp),
      actual_mb: Number(pt.total_mb?.toFixed ? pt.total_mb.toFixed(2) : pt.total_mb) || 0,
      flow_count: pt.flow_count ?? 0,
      attack_percentage: pt.attack_percentage ?? 0,
    }));

    const tailForForecast = formattedHistory.slice(-15).map((pt, idx, arr) => ({
      ...pt,
      // Connect dashed forecast segment cleanly from the latest actual point if timestamps match
      forecast_mb:
        idx === arr.length - 1 && pt.timestamp === traffic?.current_timestamp
          ? pt.actual_mb
          : null,
    }));

    if (traffic?.next_timestamp && traffic?.predicted_traffic_mb !== undefined) {
      const lastPoint = tailForForecast[tailForForecast.length - 1];
      if (!lastPoint || lastPoint.timestamp !== traffic.current_timestamp) {
        tailForForecast.push({
          timestamp: traffic.current_timestamp,
          shortTime: formatTimeShort(traffic.current_timestamp),
          actual_mb: traffic.current_traffic_mb,
          forecast_mb: traffic.current_traffic_mb,
        });
      }
      tailForForecast.push({
        timestamp: traffic.next_timestamp,
        shortTime: `${formatTimeShort(traffic.next_timestamp)} (Pred)`,
        actual_mb: null,
        forecast_mb: traffic.predicted_traffic_mb,
      });
    }

    return { trendSeries: formattedHistory, forecastSeries: tailForForecast };
  }, [traffic]);

  const changeLabel = traffic?.display_change
    ? traffic.display_change
    : traffic?.percentage_change !== null &&
      traffic?.percentage_change !== undefined &&
      isFinite(traffic.percentage_change)
    ? `${traffic.percentage_change > 0 ? '+' : ''}${traffic.percentage_change}%`
    : 'N/A';

  return (
    <div className="soc-page-enter space-y-6">
      {/* Command Center Header */}
      <SectionHeader
        icon={Activity}
        title="Security Operations Command Center"
        subtitle="Unified Level 1/Level 2 ML threat telemetry and 1-minute network bandwidth forecasting"
        badge={
          <span
            className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
              cybersecurity?.is_demo
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                : 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300'
            }`}
          >
            {cybersecurity?.is_demo ? 'Default Test Sample' : 'Uploaded CSV Analysis'}
          </span>
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            {!cybersecurity?.is_demo && (
              <button type="button" onClick={onResetDemo} className="soc-btn-secondary">
                <RotateCcw className="h-3.5 w-3.5" />
                Reset to Demo
              </button>
            )}
            <button type="button" onClick={onOpenUpload} className="soc-btn-primary">
              <UploadCloud className="h-3.5 w-3.5" />
              Analyze Network CSV
            </button>
          </div>
        }
      />

      {/* Current Session Context Banner (only real session metadata, never fabricated history) */}
      {!cybersecurity?.is_demo && sessionMeta && (
        <div className="flex flex-col gap-3 rounded-xl border border-cyan-500/25 bg-cyan-950/15 px-4 py-3 text-xs lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 shrink-0 text-cyan-400" />
              <span className="text-slate-300">
                Active Dataset:{' '}
                <strong className="font-mono text-white">{sessionMeta.fileName}</strong>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-400 tabular-nums">
              {sessionMeta.analysisId && (
                <span className="text-sky-300">ID #{sessionMeta.analysisId}</span>
              )}
              <span>Analyzed: {new Date(sessionMeta.analyzedAt).toLocaleTimeString()}</span>
              <span>Flows: {totalFlows.toLocaleString()}</span>
              <span>Attacks: {attackFlows.toLocaleString()}</span>
              <span className="text-cyan-300">Threat Rate: {attackPct}%</span>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start lg:self-center">
            <DownloadReportButton
              analysisId={sessionMeta.analysisId}
              fallbackPayload={
                !sessionMeta.analysisId
                  ? {
                      filename: sessionMeta.fileName,
                      analyzed_at: sessionMeta.analyzedAt,
                      summary,
                      attack_distribution: attackDist,
                      recent_detections: recentDetections,
                      traffic,
                    }
                  : null
              }
              onNotify={onNotify}
            />
          </div>
        </div>
      )}

      {/* 5 Core SOC KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {/* 1. Total Network Flows */}
        <div className="soc-panel soc-panel-hover rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Total Network Flows
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/20 bg-sky-500/10 text-sky-400">
              <Activity className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <p className="font-mono text-2xl font-semibold text-white tabular-nums">
              {totalFlows.toLocaleString()}
            </p>
            <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
              {benignFlows.toLocaleString()} benign ({benignPct}%)
            </p>
          </div>
        </div>

        {/* 2. Detected Attack Flows */}
        <div className="soc-panel soc-panel-hover rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Detected Attack Flows
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/20 bg-rose-500/10 text-rose-400">
              <ShieldAlert className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <p
              className={`font-mono text-2xl font-semibold tabular-nums ${
                attackFlows > 0 ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {attackFlows.toLocaleString()}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Level 1 GBDT malicious classifications
            </p>
          </div>
        </div>

        {/* 3. Threat Rate */}
        <div className="soc-panel soc-panel-hover rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Threat Rate
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/20 bg-amber-500/10 text-amber-400">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="flex items-center gap-2">
              <p className="font-mono text-2xl font-semibold text-white tabular-nums">
                {attackPct}%
              </p>
              {summary.risk_level && <RiskBadge level={`${summary.risk_level} Risk`} />}
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              Threshold-derived severity tier
            </p>
          </div>
        </div>

        {/* 4. Most Common Attack */}
        <div className="soc-panel soc-panel-hover rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Most Common Attack
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-teal-500/20 bg-teal-500/10 text-teal-400">
              <Crosshair className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <p
              title={topAttackName}
              className="truncate text-lg font-semibold text-white leading-8"
            >
              {topAttackName}
            </p>
            <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
              {topAttackEntry
                ? `${topAttackEntry.count.toLocaleString()} flows (${topAttackEntry.percentage}% of total)`
                : 'No attack categories detected'}
            </p>
          </div>
        </div>

        {/* 5. Forecasted Network Traffic */}
        <div className="soc-panel soc-panel-hover rounded-xl p-4 sm:col-span-2 lg:col-span-2 xl:col-span-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Forecasted Traffic
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-500/20 bg-cyan-500/10 text-cyan-400">
              <Radio className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline gap-2">
              <p className="font-mono text-2xl font-semibold text-cyan-300 tabular-nums">
                {traffic?.predicted_traffic_mb ?? '—'}
                <span className="ml-1 text-xs font-medium text-slate-400">MB/min</span>
              </p>
            </div>
            <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
              Delta: <span className="text-slate-200">{changeLabel}</span> · {traffic?.trend || 'stable'}
            </p>
          </div>
        </div>
      </div>

      {/* Classification Charts Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Benign vs Attack Distribution */}
        <div className="soc-panel rounded-xl p-5">
          <div className="mb-4 flex items-start justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Benign vs Attack Distribution</h2>
              <p className="text-xs text-slate-400">Level 1 binary classification split</p>
            </div>
            <span className="rounded border border-slate-800 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-slate-400">
              L1 GBDT
            </span>
          </div>

          <div className="relative h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={82}
                  paddingAngle={attackFlows > 0 && benignFlows > 0 ? 3 : 0}
                  dataKey="value"
                  stroke="none"
                >
                  {pieData.map((entry, idx) => (
                    <Cell key={`cell-${idx}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-lg font-semibold text-white tabular-nums">
                {attackPct}%
              </span>
              <span className="text-[10px] uppercase tracking-wider text-slate-400">
                Attack Share
              </span>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-800/80 pt-3 text-xs">
            <div className="flex items-center justify-between rounded-lg bg-[#080e1a] px-3 py-2">
              <span className="flex items-center gap-1.5 text-slate-300">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                Benign
              </span>
              <span className="font-mono font-medium text-white tabular-nums">
                {benignFlows.toLocaleString()}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-[#080e1a] px-3 py-2">
              <span className="flex items-center gap-1.5 text-slate-300">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                Attack
              </span>
              <span className="font-mono font-medium text-white tabular-nums">
                {attackFlows.toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        {/* Attack Category Distribution */}
        <div className="soc-panel rounded-xl p-5 lg:col-span-2">
          <div className="mb-4 flex items-start justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Attack Category Distribution</h2>
              <p className="text-xs text-slate-400">
                Level 2 multiclass attack breakdown (excluding BENIGN flows)
              </p>
            </div>
            <span className="rounded border border-slate-800 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-slate-400">
              L2 RF · {maliciousCategories.length} {maliciousCategories.length === 1 ? 'Class' : 'Classes'}
            </span>
          </div>

          {maliciousCategories.length === 0 ? (
            <EmptyState
              compact
              icon={ShieldCheck}
              title="No Malicious Categories Detected"
              description="All evaluated network flows in the current dataset were classified as BENIGN."
            />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={maliciousCategories}
                  margin={{ top: 8, right: 12, left: 0, bottom: 16 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                  <XAxis
                    dataKey="label"
                    stroke="#64748b"
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    interval={0}
                    angle={maliciousCategories.length > 4 ? -15 : 0}
                    textAnchor={maliciousCategories.length > 4 ? 'end' : 'middle'}
                    height={maliciousCategories.length > 4 ? 52 : 30}
                  />
                  <YAxis stroke="#64748b" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(56, 189, 248, 0.06)' }} />
                  <Bar
                    dataKey="count"
                    name="Detected Flows"
                    fill="#0ea5e9"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={48}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Traffic Trend & Forecast Visualizations Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Historical Network Traffic Trend */}
        <div className="soc-panel rounded-xl p-5">
          <div className="mb-4 flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">Network Traffic Trend</h2>
              <p className="text-xs text-slate-400">
                1-minute aggregated throughput volume (MB/min) from time-series telemetry
              </p>
            </div>
            <Link
              to="/traffic"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300"
            >
              Details <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {trendSeries.length === 0 ? (
            <EmptyState
              compact
              icon={Radio}
              title="No Traffic Telemetry Available"
              description="Time-series traffic history could not be loaded from the backend."
            />
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendSeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="trafficAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                  <XAxis
                    dataKey="shortTime"
                    stroke="#64748b"
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                    minTickGap={24}
                  />
                  <YAxis
                    stroke="#64748b"
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    unit=" MB"
                    width={62}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="actual_mb"
                    name="Traffic Volume (MB/min)"
                    stroke="#0ea5e9"
                    strokeWidth={2}
                    fill="url(#trafficAreaGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Traffic Forecast Visualization */}
        <div className="soc-panel rounded-xl p-5">
          <div className="mb-4 flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">Next-Minute Traffic Forecast</h2>
              <p className="text-xs text-slate-400">
                Recent intervals + predicted 1-minute volume ({traffic?.next_timestamp || 'Next interval'})
              </p>
            </div>
            <span className="rounded border border-cyan-500/25 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-300 tabular-nums">
              Pred: {traffic?.predicted_traffic_mb ?? '—'} MB/min
            </span>
          </div>

          {forecastSeries.length === 0 ? (
            <EmptyState
              compact
              icon={Radio}
              title="Forecast Unavailable"
              description="No traffic forecast output was returned by the backend."
            />
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={forecastSeries}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                  <XAxis
                    dataKey="shortTime"
                    stroke="#64748b"
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                    minTickGap={16}
                  />
                  <YAxis
                    stroke="#64748b"
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    unit=" MB"
                    width={62}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend wrapperStyle={{ fontSize: '11px', color: '#94a3b8' }} />
                  <Line
                    type="monotone"
                    dataKey="actual_mb"
                    name="Actual Volume (MB)"
                    stroke="#14b8a6"
                    strokeWidth={2}
                    dot={{ r: 2.5, fill: '#14b8a6' }}
                    connectNulls={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="forecast_mb"
                    name="1-Min Forecast (MB)"
                    stroke="#38bdf8"
                    strokeWidth={2.5}
                    strokeDasharray="5 5"
                    dot={{ r: 4, fill: '#38bdf8', stroke: '#060b14', strokeWidth: 1.5 }}
                    connectNulls
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Recent Flow Detections Preview Table */}
      <div className="soc-panel rounded-xl p-5">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Recent Classified Flow Sample</h2>
            <p className="text-xs text-slate-400">
              Top {Math.min(8, recentDetections.length)} of {recentDetections.length} sample flows returned by the ML classification pipeline
            </p>
          </div>
          <Link
            to="/threats"
            className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300"
          >
            Open Threat Detection Center <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recentDetections.length === 0 ? (
          <EmptyState
            compact
            icon={ShieldCheck}
            title="No Flow Sample Available"
            description="Upload a network flow CSV to inspect individual flow predictions."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-[#080e1a] text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Flow Index</th>
                  <th className="px-3.5 py-2.5 font-medium">ML Binary Output</th>
                  <th className="px-3.5 py-2.5 font-medium">ML Attack Category</th>
                  <th className="px-3.5 py-2.5 font-medium">Model Confidence</th>
                  <th className="px-3.5 py-2.5 font-medium">Derived Severity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {recentDetections.slice(0, 8).map((det) => (
                  <tr key={det.id} className="transition-colors hover:bg-slate-900/50">
                    <td className="px-3.5 py-2.5 font-mono text-slate-300 tabular-nums">
                      #{det.flow_index}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                          det.binary_prediction === 'BENIGN'
                            ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
                            : 'border-rose-500/25 bg-rose-500/10 text-rose-300'
                        }`}
                      >
                        {det.binary_prediction === 'BENIGN' ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <ShieldAlert className="h-3 w-3" />
                        )}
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

      {/* Recent Analysis History (Persisted in SQLite) */}
      <div className="soc-panel rounded-xl p-5">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-sky-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">Recent CSV Analysis History</h2>
              <p className="text-xs text-slate-400">
                Latest completed CSV analyses retained in the SQLite database
              </p>
            </div>
          </div>
          <Link
            to="/history"
            className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300"
          >
            View All History <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recentHistory.length === 0 ? (
          <EmptyState
            compact
            icon={History}
            title="No Saved CSV Analyses Yet"
            description="Upload a CSV file to automatically record its results in Analysis History."
            actionLabel="Analyze Network CSV"
            onAction={onOpenUpload}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-[#080e1a] text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Dataset Filename</th>
                  <th className="px-3.5 py-2.5 font-medium">Analysis Timestamp</th>
                  <th className="px-3.5 py-2.5 font-medium">Total Flows</th>
                  <th className="px-3.5 py-2.5 font-medium">Attack Flows</th>
                  <th className="px-3.5 py-2.5 font-medium">Threat %</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {recentHistory.map((item) => (
                  <tr key={item.id} className="transition-colors hover:bg-slate-900/50">
                    <td className="px-3.5 py-2.5 font-mono font-medium text-white max-w-[200px] truncate">
                      {item.filename}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-[11px] text-slate-400 whitespace-nowrap tabular-nums">
                      {new Date(item.analysis_date).toLocaleString()}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-slate-200 tabular-nums">
                      {item.total_flows.toLocaleString()}
                    </td>
                    <td
                      className={`px-3.5 py-2.5 font-mono tabular-nums ${
                        item.attack_flows > 0 ? 'text-rose-400' : 'text-emerald-400'
                      }`}
                    >
                      {item.attack_flows.toLocaleString()}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-cyan-300 tabular-nums">
                      {item.threat_percentage}%
                    </td>
                    <td className="px-3.5 py-2.5 text-right">
                      <Link
                        to={`/history/${item.id}`}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-400 hover:text-sky-300"
                      >
                        <Eye className="h-3 w-3" />
                        Inspect
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* System Capability Notice */}
      {health && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-[#080e1a] px-4 py-2.5 text-[11px] text-slate-400">
          <span>
            Active Models:{' '}
            <span className="text-slate-200">{health.binary_model}</span> ·{' '}
            <span className="text-slate-200">{health.multiclass_model}</span> ·{' '}
            <span className="text-slate-200">{health.traffic_forecaster}</span>
          </span>
          <Link to="/models" className="text-sky-400 hover:text-sky-300">
            View empirical model benchmarks &rarr;
          </Link>
        </div>
      )}
    </div>
  );
};
