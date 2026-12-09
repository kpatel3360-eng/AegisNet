import React, { useMemo, useState } from 'react';
import {
  ShieldAlert,
  CheckCircle2,
  Search,
  Filter,
  Info,
  ArrowUpDown,
  UploadCloud,
  ShieldCheck,
  RotateCcw,
} from 'lucide-react';
import { DownloadReportButton } from '../components/DownloadReportButton';
import { EmptyState, RiskBadge, SectionHeader } from '../components/ui/StateViews';

export const ThreatDetection = ({ data, sessionMeta, onOpenUpload, onNotify }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [binaryFilter, setBinaryFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [riskFilter, setRiskFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('flow_asc');

  if (!data?.cybersecurity) {
    return (
      <div className="soc-page-enter">
        <EmptyState
          icon={ShieldAlert}
          title="No Threat Analysis Available"
          description="Upload a CIC-IDS2017 compatible network flow CSV to run Level 1 & Level 2 threat detection."
          actionLabel="Analyze Network CSV"
          onAction={onOpenUpload}
        />
      </div>
    );
  }

  const { summary, attack_distribution = [], recent_detections = [], is_demo } = data.cybersecurity;

  const uniqueCategories = useMemo(() => {
    const set = new Set(recent_detections.map((d) => d.attack_type));
    return Array.from(set);
  }, [recent_detections]);

  const filteredDetections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = recent_detections.filter((det) => {
      if (binaryFilter !== 'ALL' && det.binary_prediction !== binaryFilter) return false;
      if (categoryFilter !== 'ALL' && det.attack_type !== categoryFilter) return false;
      if (riskFilter !== 'ALL' && det.risk !== riskFilter) return false;
      if (q) {
        const flowMatch = `#${det.flow_index}`.toLowerCase().includes(q) || String(det.flow_index).includes(q);
        const typeMatch = (det.attack_type || '').toLowerCase().includes(q);
        const statusMatch = (det.binary_prediction || '').toLowerCase().includes(q);
        const riskMatch = (det.risk || '').toLowerCase().includes(q);
        return flowMatch || typeMatch || statusMatch || riskMatch;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'flow_asc') return a.flow_index - b.flow_index;
      if (sortBy === 'flow_desc') return b.flow_index - a.flow_index;
      if (sortBy === 'conf_desc') return b.confidence - a.confidence;
      if (sortBy === 'conf_asc') return a.confidence - b.confidence;
      return 0;
    });
  }, [recent_detections, searchQuery, binaryFilter, categoryFilter, riskFilter, sortBy]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    binaryFilter !== 'ALL' ||
    categoryFilter !== 'ALL' ||
    riskFilter !== 'ALL';

  const clearFilters = () => {
    setSearchQuery('');
    setBinaryFilter('ALL');
    setCategoryFilter('ALL');
    setRiskFilter('ALL');
  };

  const deriveCategorySeverity = (item) => {
    if (item.label === 'BENIGN') return 'Low';
    if (item.percentage >= 25) return 'Critical';
    if (item.percentage > 10) return 'High';
    return 'Medium';
  };

  return (
    <div className="soc-page-enter space-y-6">
      {/* Header */}
      <SectionHeader
        icon={ShieldAlert}
        title="Threat Detection Center"
        subtitle="Level 1 Binary (GBDT) & Level 2 Multiclass (Random Forest) flow classification results"
        badge={
          <span
            className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
              is_demo
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                : 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300'
            }`}
          >
            {is_demo ? 'Demo Sample (1,000 flows)' : sessionMeta?.fileName || 'Uploaded CSV'}
          </span>
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            {!is_demo && sessionMeta && (
              <DownloadReportButton
                analysisId={sessionMeta.analysisId}
                fallbackPayload={
                  !sessionMeta.analysisId
                    ? {
                        filename: sessionMeta.fileName,
                        analyzed_at: sessionMeta.analyzedAt,
                        summary,
                        attack_distribution,
                        recent_detections,
                        traffic: data.traffic,
                      }
                    : null
                }
                onNotify={onNotify}
              />
            )}
            <button type="button" onClick={onOpenUpload} className="soc-btn-primary">
              <UploadCloud className="h-3.5 w-3.5" />
              Analyze New CSV
            </button>
          </div>
        }
      />

      {/* ML Output vs Derived Severity Distinction Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-sky-500/25 bg-sky-950/20 px-4 py-3 text-xs text-slate-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
        <p className="leading-relaxed">
          <strong className="font-semibold text-white">Prediction vs. Severity Distinction:</strong>{' '}
          <span className="text-cyan-300">ML Predictions</span> (Binary Status, Attack Category, and Confidence %) are direct outputs from the trained LightGBM classifiers.{' '}
          <span className="text-amber-300">Risk Severity Labels</span> (Low / Medium / High / Critical) are heuristic rule-based tiers derived from attack rate and prediction confidence to assist triage.
        </p>
      </div>

      {/* Summary KPI Bar */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="soc-panel rounded-xl p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Total Analyzed Flows
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
            {summary.total_flows.toLocaleString()}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Evaluated across 46 flow features</p>
        </div>

        <div className="soc-panel rounded-xl p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Benign Flows
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
            {summary.benign_flows.toLocaleString()}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
            {summary.total_flows > 0
              ? `${((summary.benign_flows / summary.total_flows) * 100).toFixed(2)}% of total`
              : '0% of total'}
          </p>
        </div>

        <div className="soc-panel rounded-xl p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Malicious Flows
          </p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              summary.attack_flows > 0 ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {summary.attack_flows.toLocaleString()}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Top category:{' '}
            <span className="text-slate-200">
              {summary.attack_flows > 0 && summary.most_common_attack !== 'BENIGN'
                ? summary.most_common_attack
                : 'None Detected'}
            </span>
          </p>
        </div>

        <div className="soc-panel rounded-xl p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Threat Percentage
          </p>
          <div className="mt-2 flex items-center gap-2.5">
            <p className="font-mono text-2xl font-semibold text-white tabular-nums">
              {summary.attack_percentage}%
            </p>
            <RiskBadge level={`${summary.risk_level} Severity`} />
          </div>
          <p className="mt-1 text-[11px] text-slate-400">Derived dataset-level risk tier</p>
        </div>
      </div>

      {/* Attack Category Breakdown Table */}
      <div className="soc-panel rounded-xl p-5">
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Attack Category Breakdown</h2>
            <p className="text-xs text-slate-400">
              Complete distribution of Level 2 multiclass predictions across the analyzed dataset
            </p>
          </div>
          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
            {attack_distribution.length} {attack_distribution.length === 1 ? 'Category' : 'Categories'} Observed
          </span>
        </div>

        {attack_distribution.length === 0 ? (
          <EmptyState
            compact
            icon={ShieldCheck}
            title="No Classification Breakdown Available"
            description="No categories were returned for the current dataset."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-[#080e1a] text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">ML Predicted Category</th>
                  <th className="px-4 py-3 font-medium">Flow Count</th>
                  <th className="px-4 py-3 font-medium">Share of Dataset</th>
                  <th className="px-4 py-3 font-medium">Distribution</th>
                  <th className="px-4 py-3 font-medium">Derived Severity Tier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {attack_distribution.map((item, idx) => {
                  const isBenign = item.label === 'BENIGN';
                  const derivedTier = deriveCategorySeverity(item);
                  return (
                    <tr key={idx} className="transition-colors hover:bg-slate-900/50">
                      <td className="px-4 py-3 font-medium text-white">
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-2 w-2 rounded-full ${
                              isBenign ? 'bg-emerald-500' : 'bg-rose-500'
                            }`}
                          />
                          <span>{item.label}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-200 tabular-nums">
                        {item.count.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-mono text-cyan-300 tabular-nums">
                        {item.percentage}%
                      </td>
                      <td className="px-4 py-3 w-48">
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full rounded-full ${
                              isBenign ? 'bg-emerald-500' : 'bg-sky-500'
                            }`}
                            style={{ width: `${Math.min(100, Math.max(2, item.percentage))}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <RiskBadge level={derivedTier} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Searchable & Filterable Individual Flow Table */}
      <div className="soc-panel rounded-xl p-5">
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Individual Flow Predictions</h2>
            <p className="text-xs text-slate-400">
              Showing {filteredDetections.length} of {recent_detections.length} sample flow records returned by the backend
            </p>
          </div>

          {/* Search & Filter Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search flow # or category..."
                aria-label="Search individual flow predictions"
                className="soc-input w-full pl-8 sm:w-48"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <Filter className="h-3.5 w-3.5 text-slate-500" />
              <select
                value={binaryFilter}
                onChange={(e) => setBinaryFilter(e.target.value)}
                aria-label="Filter by binary prediction"
                className="soc-input"
              >
                <option value="ALL">All Statuses</option>
                <option value="ATTACK">ATTACK</option>
                <option value="BENIGN">BENIGN</option>
              </select>
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by attack category"
              className="soc-input"
            >
              <option value="ALL">All Categories</option>
              {uniqueCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value)}
              aria-label="Filter by derived risk severity"
              className="soc-input"
            >
              <option value="ALL">All Severities</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>

            <div className="flex items-center gap-1.5">
              <ArrowUpDown className="h-3.5 w-3.5 text-slate-500" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort flow predictions"
                className="soc-input"
              >
                <option value="flow_asc">Flow Index ↑</option>
                <option value="flow_desc">Flow Index ↓</option>
                <option value="conf_desc">Confidence ↓</option>
                <option value="conf_asc">Confidence ↑</option>
              </select>
            </div>

            {hasActiveFilters && (
              <button type="button" onClick={clearFilters} className="soc-btn-secondary">
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            )}
          </div>
        </div>

        {recent_detections.length === 0 ? (
          <EmptyState
            compact
            icon={ShieldCheck}
            title="No Individual Flow Records Returned"
            description="Upload a network flow CSV file to inspect per-flow classifications."
          />
        ) : filteredDetections.length === 0 ? (
          <EmptyState
            compact
            icon={Search}
            title="No Matching Flows"
            description="No flow records match your current search or filter criteria."
            actionLabel="Clear Filters"
            onAction={clearFilters}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-[#080e1a] text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Flow Index</th>
                  <th className="px-4 py-3 font-medium">Level 1 ML Output</th>
                  <th className="px-4 py-3 font-medium">Level 2 ML Category</th>
                  <th className="px-4 py-3 font-medium">ML Confidence</th>
                  <th className="px-4 py-3 font-medium">Derived Risk Tag</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredDetections.map((det) => (
                  <tr key={det.id} className="transition-colors hover:bg-slate-900/50">
                    <td className="px-4 py-3 font-mono text-slate-300 tabular-nums">
                      #{det.flow_index}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-[11px] font-medium ${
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
                    <td className="px-4 py-3 font-medium text-white">{det.attack_type}</td>
                    <td className="px-4 py-3 font-mono text-cyan-300 tabular-nums">
                      <div className="flex items-center gap-2">
                        <span>{det.confidence}%</span>
                        <div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-slate-800 sm:block">
                          <div
                            className="h-full rounded-full bg-cyan-400"
                            style={{ width: `${Math.min(100, det.confidence)}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <RiskBadge level={det.risk} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
