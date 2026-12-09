import React, { useMemo } from 'react';
import {
  BarChart3,
  ShieldAlert,
  Radio,
  Activity,
  ShieldCheck,
  UploadCloud,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
  ComposedChart,
  Area,
  Line,
} from 'recharts';
import { EmptyState, SectionHeader } from '../components/ui/StateViews';

const formatTimeShort = (ts) => {
  if (!ts) return '';
  const parts = String(ts).split(' ');
  const t = parts[1] || parts[0];
  return t.slice(0, 5);
};

const AnalyticsTooltip = ({ active, payload, label }) => {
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

export const Analytics = ({ data, onOpenUpload }) => {
  const cybersecurity = data?.cybersecurity;
  const traffic = data?.traffic;

  const summary = cybersecurity?.summary;
  const attackDist = cybersecurity?.attack_distribution || [];

  const attackOnly = useMemo(
    () => attackDist.filter((item) => item.label !== 'BENIGN'),
    [attackDist]
  );

  // Compute descriptive traffic statistics strictly from backend traffic.history
  const trafficStats = useMemo(() => {
    const history = Array.isArray(traffic?.history) ? traffic.history : [];
    if (history.length === 0) return null;

    const volumes = history.map((h) => Number(h.total_mb) || 0);
    const totalFlowsWindow = history.reduce((acc, h) => acc + (Number(h.flow_count) || 0), 0);
    const totalPacketsWindow = history.reduce((acc, h) => acc + (Number(h.total_packets) || 0), 0);
    const avgAttackPct =
      history.reduce((acc, h) => acc + (Number(h.attack_percentage) || 0), 0) / history.length;

    const minMb = Math.min(...volumes);
    const maxMb = Math.max(...volumes);
    const avgMb = volumes.reduce((a, b) => a + b, 0) / volumes.length;

    return {
      intervals: history.length,
      minMb: minMb.toFixed(2),
      maxMb: maxMb.toFixed(2),
      avgMb: avgMb.toFixed(2),
      totalFlowsWindow,
      totalPacketsWindow,
      avgAttackPct: avgAttackPct.toFixed(2),
      series: history.map((h) => ({
        shortTime: formatTimeShort(h.timestamp),
        timestamp: h.timestamp,
        total_mb: Number(Number(h.total_mb).toFixed(2)),
        flow_count: Number(h.flow_count) || 0,
        attack_percentage: Number(Number(h.attack_percentage).toFixed(2)),
      })),
    };
  }, [traffic]);

  if (!data || (!cybersecurity && !traffic)) {
    return (
      <div className="soc-page-enter">
        <EmptyState
          icon={BarChart3}
          title="No Analytics Data Available"
          description="Connect to the backend or upload a network flow CSV file to view attack and traffic analytics."
          actionLabel="Analyze Network CSV"
          onAction={onOpenUpload}
        />
      </div>
    );
  }

  const benignVsAttackData = summary
    ? [
        { name: 'Benign Flows', value: summary.benign_flows, color: '#10b981' },
        { name: 'Attack Flows', value: summary.attack_flows, color: '#f43f5e' },
      ]
    : [];

  return (
    <div className="soc-page-enter space-y-6">
      <SectionHeader
        icon={BarChart3}
        title="Security & Traffic Analytics"
        subtitle="Statistical breakdown of attack distributions, benign vs malicious ratios, and network traffic window metrics"
        action={
          <button type="button" onClick={onOpenUpload} className="soc-btn-primary">
            <UploadCloud className="h-3.5 w-3.5" />
            Analyze CSV
          </button>
        }
      />

      {/* Row 1: Benign vs Attack Comparison + Attack Distribution */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Benign vs Attack Comparison */}
        <div className="soc-panel rounded-xl p-5">
          <h2 className="text-sm font-semibold text-white">Benign vs Attack Comparison</h2>
          <p className="mb-4 text-xs text-slate-400">
            Binary traffic composition for the currently loaded dataset
          </p>

          {!summary ? (
            <EmptyState
              compact
              icon={ShieldCheck}
              title="No Flow Analysis Loaded"
              description="Upload a CSV file to generate benign vs attack analytics."
            />
          ) : (
            <>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={benignVsAttackData}
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={80}
                      paddingAngle={
                        summary.benign_flows > 0 && summary.attack_flows > 0 ? 3 : 0
                      }
                      dataKey="value"
                      stroke="none"
                    >
                      {benignVsAttackData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<AnalyticsTooltip />} />
                    <Legend wrapperStyle={{ fontSize: '11px', color: '#94a3b8' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5 border-t border-slate-800/80 pt-3 text-xs">
                <div className="soc-subpanel rounded-lg p-2.5">
                  <p className="text-[11px] text-slate-400">Benign Ratio</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-emerald-400 tabular-nums">
                    {summary.total_flows > 0
                      ? ((summary.benign_flows / summary.total_flows) * 100).toFixed(2)
                      : '0.00'}
                    %
                  </p>
                </div>
                <div className="soc-subpanel rounded-lg p-2.5">
                  <p className="text-[11px] text-slate-400">Attack Ratio</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-rose-400 tabular-nums">
                    {summary.attack_percentage}%
                  </p>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Attack Distribution & Frequency Chart */}
        <div className="soc-panel rounded-xl p-5 lg:col-span-2">
          <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Attack Distribution & Category Frequency
              </h2>
              <p className="text-xs text-slate-400">
                Detected malicious flow counts across Level 2 attack categories
              </p>
            </div>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
              {attackOnly.length} Attack {attackOnly.length === 1 ? 'Type' : 'Types'}
            </span>
          </div>

          {!summary ? (
            <EmptyState
              compact
              icon={ShieldAlert}
              title="No Analysis Loaded"
              description="Upload a network CSV to inspect attack frequency."
            />
          ) : attackOnly.length === 0 ? (
            <EmptyState
              compact
              icon={ShieldCheck}
              title="Zero Attack Flows Detected"
              description="All flows in the current dataset were classified as BENIGN, so no malicious attack frequency chart is populated."
            />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={attackOnly}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 16, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                  <XAxis type="number" stroke="#64748b" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={140}
                    stroke="#64748b"
                    tick={{ fontSize: 11, fill: '#cbd5e1' }}
                  />
                  <Tooltip content={<AnalyticsTooltip />} cursor={{ fill: 'rgba(56, 189, 248, 0.06)' }} />
                  <Legend wrapperStyle={{ fontSize: '11px', color: '#94a3b8' }} />
                  <Bar
                    dataKey="count"
                    name="Flow Frequency"
                    fill="#0ea5e9"
                    radius={[0, 4, 4, 0]}
                    maxBarSize={26}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Row 2: Ranked Attack Frequency Table */}
      <div className="soc-panel rounded-xl p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Category Frequency Matrix</h2>
            <p className="text-xs text-slate-400">
              Exact counts and dataset share for every predicted label
            </p>
          </div>
        </div>

        {attackDist.length === 0 ? (
          <EmptyState
            compact
            icon={Activity}
            title="No Category Metrics Available"
            description="Run an analysis to populate the frequency matrix."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-[#080e1a] text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Rank</th>
                  <th className="px-4 py-2.5 font-medium">Classification Label</th>
                  <th className="px-4 py-2.5 font-medium">Flow Frequency</th>
                  <th className="px-4 py-2.5 font-medium">Percentage Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {attackDist.map((item, idx) => (
                  <tr key={item.label} className="hover:bg-slate-900/50">
                    <td className="px-4 py-2.5 font-mono text-slate-500 tabular-nums">
                      #{idx + 1}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-white">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            item.label === 'BENIGN' ? 'bg-emerald-500' : 'bg-rose-500'
                          }`}
                        />
                        {item.label}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-200 tabular-nums">
                      {item.count.toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-cyan-300 tabular-nums">
                      {item.percentage}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Row 3: Traffic Statistics & Time-Series Window Telemetry */}
      <div className="soc-panel rounded-xl p-5">
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Network Traffic Window Statistics</h2>
            <p className="text-xs text-slate-400">
              Aggregate statistics computed across the {trafficStats?.intervals || 0} observed 1-minute intervals returned by the traffic service
            </p>
          </div>
          <span className="font-mono text-[11px] text-slate-400">
            Latest: {traffic?.current_timestamp || '—'}
          </span>
        </div>

        {!trafficStats ? (
          <EmptyState
            compact
            icon={Radio}
            title="Traffic Statistics Unavailable"
            description="Time-series traffic history could not be loaded."
          />
        ) : (
          <>
            <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <div className="soc-subpanel rounded-lg p-3">
                <p className="text-[11px] text-slate-400">Avg Volume</p>
                <p className="mt-1 font-mono text-base font-semibold text-white tabular-nums">
                  {trafficStats.avgMb} <span className="text-[11px] text-slate-400">MB/m</span>
                </p>
              </div>
              <div className="soc-subpanel rounded-lg p-3">
                <p className="text-[11px] text-slate-400">Peak Volume</p>
                <p className="mt-1 font-mono text-base font-semibold text-cyan-300 tabular-nums">
                  {trafficStats.maxMb} <span className="text-[11px] text-slate-400">MB/m</span>
                </p>
              </div>
              <div className="soc-subpanel rounded-lg p-3">
                <p className="text-[11px] text-slate-400">Min Volume</p>
                <p className="mt-1 font-mono text-base font-semibold text-slate-200 tabular-nums">
                  {trafficStats.minMb} <span className="text-[11px] text-slate-400">MB/m</span>
                </p>
              </div>
              <div className="soc-subpanel rounded-lg p-3">
                <p className="text-[11px] text-slate-400">Window Flows</p>
                <p className="mt-1 font-mono text-base font-semibold text-white tabular-nums">
                  {trafficStats.totalFlowsWindow.toLocaleString()}
                </p>
              </div>
              <div className="soc-subpanel rounded-lg p-3">
                <p className="text-[11px] text-slate-400">Window Packets</p>
                <p className="mt-1 font-mono text-base font-semibold text-white tabular-nums">
                  {trafficStats.totalPacketsWindow.toLocaleString()}
                </p>
              </div>
              <div className="soc-subpanel rounded-lg p-3">
                <p className="text-[11px] text-slate-400">Mean Window Attack %</p>
                <p className="mt-1 font-mono text-base font-semibold text-amber-300 tabular-nums">
                  {trafficStats.avgAttackPct}%
                </p>
              </div>
            </div>

            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={trafficStats.series}
                  margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="analyticsVolFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.22} />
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
                    width={62}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    stroke="#64748b"
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    unit="%"
                    width={46}
                  />
                  <Tooltip content={<AnalyticsTooltip />} />
                  <Legend wrapperStyle={{ fontSize: '11px', color: '#94a3b8' }} />
                  <Area
                    yAxisId="left"
                    type="monotone"
                    dataKey="total_mb"
                    name="Traffic Volume (MB/min)"
                    stroke="#14b8a6"
                    strokeWidth={2}
                    fill="url(#analyticsVolFill)"
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="attack_percentage"
                    name="Interval Attack %"
                    stroke="#f43f5e"
                    strokeWidth={1.75}
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
