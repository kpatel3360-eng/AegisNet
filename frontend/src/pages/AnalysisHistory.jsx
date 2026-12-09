import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  History,
  Search,
  Filter,
  Calendar,
  ArrowUpDown,
  Eye,
  Trash2,
  UploadCloud,
  RotateCcw,
  Activity,
  ShieldAlert,
  FileSpreadsheet,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  X,
} from 'lucide-react';
import { clearAllHistory, deleteHistoryRecord, fetchHistory } from '../services/api';
import {
  EmptyState,
  ErrorBanner,
  RiskBadge,
  SectionHeader,
  SkeletonBlock,
} from '../components/ui/StateViews';

const formatDateTime = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
};

const ConfirmDeleteModal = ({
  isOpen,
  title,
  description,
  confirmLabel,
  loading,
  onCancel,
  onConfirm,
}) => {
  if (!isOpen) return null;
  return (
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
              <h3 className="text-sm font-semibold text-white">{title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            aria-label="Close confirmation dialog"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2.5 border-t border-slate-800 pt-4">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="soc-btn-secondary"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-500 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Deleting...
              </>
            ) : (
              <>
                <Trash2 className="h-3.5 w-3.5" />
                {confirmLabel}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export const AnalysisHistory = ({ onOpenUpload, onNotify, historyRefreshKey }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [attackCategory, setAttackCategory] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState('date_desc');

  const [deleteTarget, setDeleteTarget] = useState(null); // { id, filename }
  const [clearAllOpen, setClearAllOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchHistory({
        page,
        per_page: 10,
        search,
        attack_category: attackCategory,
        start_date: startDate,
        end_date: endDate,
        sort_by: sortBy,
      });
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load analysis history.');
    } finally {
      setLoading(false);
    }
  }, [page, search, attackCategory, startDate, endDate, sortBy]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory, historyRefreshKey]);

  const hasFilters = Boolean(search || attackCategory || startDate || endDate || sortBy !== 'date_desc');

  const resetFilters = () => {
    setSearch('');
    setAttackCategory('');
    setStartDate('');
    setEndDate('');
    setSortBy('date_desc');
    setPage(1);
  };

  const handleConfirmDeleteOne = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteHistoryRecord(deleteTarget.id);
      setDeleteTarget(null);
      if (onNotify) {
        onNotify({
          type: 'success',
          title: 'History Record Deleted',
          message: `Removed analysis #${deleteTarget.id} (${deleteTarget.filename}) from SQLite history.`,
        });
      }
      // Adjust page if we deleted the last item on a page > 1
      if (data?.items?.length === 1 && page > 1) {
        setPage((p) => p - 1);
      } else {
        loadHistory();
      }
    } catch (err) {
      if (onNotify) {
        onNotify({
          type: 'error',
          title: 'Delete Failed',
          message: err.message || 'Unable to delete analysis record.',
        });
      }
    } finally {
      setDeleting(false);
    }
  };

  const handleConfirmClearAll = async () => {
    setDeleting(true);
    try {
      const res = await clearAllHistory();
      setClearAllOpen(false);
      setPage(1);
      loadHistory();
      if (onNotify) {
        onNotify({
          type: 'info',
          title: 'Analysis History Cleared',
          message: `Deleted ${res.deleted_count} saved analysis records from the database.`,
        });
      }
    } catch (err) {
      if (onNotify) {
        onNotify({
          type: 'error',
          title: 'Clear History Failed',
          message: err.message || 'Unable to clear analysis history.',
        });
      }
    } finally {
      setDeleting(false);
    }
  };

  const aggregates = data?.aggregates || {
    total_analyses: 0,
    total_flows_analyzed: 0,
    total_attacks_detected: 0,
  };
  const items = data?.items || [];
  const pagination = data?.pagination || { page: 1, per_page: 10, total_items: 0, total_pages: 1 };
  const categories = data?.available_categories || [];

  return (
    <div className="soc-page-enter space-y-6">
      <SectionHeader
        icon={History}
        title="CSV Analysis History"
        subtitle="Persistent SQLite audit log of completed network flow CSV analyses for review, comparison, and triage"
        badge={
          <span className="rounded-md border border-sky-500/25 bg-sky-500/10 px-2 py-0.5 font-mono text-[11px] font-medium text-sky-300 tabular-nums">
            {aggregates.total_analyses} Saved
          </span>
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            {aggregates.total_analyses > 0 && (
              <button
                type="button"
                onClick={() => setClearAllOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear History
              </button>
            )}
            <button type="button" onClick={onOpenUpload} className="soc-btn-primary">
              <UploadCloud className="h-3.5 w-3.5" />
              Analyze New CSV
            </button>
          </div>
        }
      />

      {/* Aggregate Counters */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="soc-panel rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Total Saved Analyses
            </span>
            <FileSpreadsheet className="h-4 w-4 text-sky-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
            {aggregates.total_analyses.toLocaleString()}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Completed CSV runs stored in SQLite
          </p>
        </div>

        <div className="soc-panel rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Total Flows Analyzed
            </span>
            <Activity className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
            {aggregates.total_flows_analyzed.toLocaleString()}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Aggregate flow sum across all saved analyses
          </p>
        </div>

        <div className="soc-panel rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Total Attacks Detected
            </span>
            <ShieldAlert className="h-4 w-4 text-rose-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-rose-400 tabular-nums">
            {aggregates.total_attacks_detected.toLocaleString()}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Aggregate count across saved analyses (not unique incidents)
          </p>
        </div>
      </div>

      {error && (
        <ErrorBanner
          title="Unable to Load Analysis History"
          message={error}
          onRetry={loadHistory}
        />
      )}

      {/* Search & Filter Toolbar */}
      <div className="soc-panel rounded-xl p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {/* Filename Search */}
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search dataset filename..."
              aria-label="Search by filename"
              className="soc-input w-full pl-8"
            />
          </div>

          {/* Attack Category Filter */}
          <div className="flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5 shrink-0 text-slate-500" />
            <select
              value={attackCategory}
              onChange={(e) => {
                setAttackCategory(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by attack category"
              className="soc-input w-full"
            >
              <option value="">All Attack Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Start Date */}
          <div className="relative flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-500" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              aria-label="Filter start date"
              title="From date (UTC)"
              className="soc-input w-full"
            />
          </div>

          {/* End Date */}
          <div className="relative flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-500" />
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              aria-label="Filter end date"
              title="To date (UTC)"
              className="soc-input w-full"
            />
          </div>

          {/* Sort */}
          <div className="flex items-center gap-1.5">
            <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-slate-500" />
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              aria-label="Sort analyses"
              className="soc-input w-full"
            >
              <option value="date_desc">Newest First</option>
              <option value="date_asc">Oldest First</option>
              <option value="threat_desc">Highest Threat Rate</option>
              <option value="flows_desc">Most Flows</option>
            </select>
          </div>
        </div>

        {hasFilters && (
          <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs">
            <span className="text-slate-400">
              Showing {pagination.total_items} matching{' '}
              {pagination.total_items === 1 ? 'record' : 'records'}
            </span>
            <button type="button" onClick={resetFilters} className="soc-btn-secondary">
              <RotateCcw className="h-3 w-3" />
              Reset Filters
            </button>
          </div>
        )}
      </div>

      {/* History Table */}
      <div className="soc-panel rounded-xl p-5">
        {loading ? (
          <div className="space-y-3">
            <SkeletonBlock className="h-9 w-full" />
            {Array.from({ length: 5 }).map((_, i) => (
              <SkeletonBlock key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          aggregates.total_analyses === 0 ? (
            <EmptyState
              icon={History}
              title="No Saved CSV Analyses Yet"
              description="Upload and analyze a CIC-IDS2017 compatible CSV file to automatically record its detection summary in SQLite history."
              actionLabel="Analyze Network CSV"
              onAction={onOpenUpload}
            />
          ) : (
            <EmptyState
              icon={Search}
              title="No Matching History Records"
              description="No saved analyses match your current filename search, attack category, or date range."
              actionLabel="Reset Filters"
              onAction={resetFilters}
            />
          )
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 bg-[#080e1a] text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-3.5 py-3 font-medium">Analysis ID</th>
                    <th className="px-3.5 py-3 font-medium">Dataset Filename</th>
                    <th className="px-3.5 py-3 font-medium">Date &amp; Time</th>
                    <th className="px-3.5 py-3 font-medium">Total Flows</th>
                    <th className="px-3.5 py-3 font-medium">Attack Flows</th>
                    <th className="px-3.5 py-3 font-medium">Threat Rate</th>
                    <th className="px-3.5 py-3 font-medium">Most Common Attack</th>
                    <th className="px-3.5 py-3 font-medium">Status</th>
                    <th className="px-3.5 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {items.map((item) => (
                    <tr key={item.id} className="transition-colors hover:bg-slate-900/50">
                      <td className="px-3.5 py-3 font-mono text-sky-300 tabular-nums">
                        #{item.id}
                      </td>
                      <td className="px-3.5 py-3 font-mono font-medium text-white max-w-[220px] truncate" title={item.filename}>
                        {item.filename}
                      </td>
                      <td className="px-3.5 py-3 font-mono text-[11px] text-slate-400 whitespace-nowrap tabular-nums">
                        {formatDateTime(item.analysis_date)}
                      </td>
                      <td className="px-3.5 py-3 font-mono text-slate-200 tabular-nums">
                        {item.total_flows.toLocaleString()}
                      </td>
                      <td
                        className={`px-3.5 py-3 font-mono font-medium tabular-nums ${
                          item.attack_flows > 0 ? 'text-rose-400' : 'text-emerald-400'
                        }`}
                      >
                        {item.attack_flows.toLocaleString()}
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-white tabular-nums">
                            {item.threat_percentage}%
                          </span>
                          {item.risk_level && <RiskBadge level={item.risk_level} />}
                        </div>
                      </td>
                      <td className="px-3.5 py-3 font-medium text-slate-200">
                        {item.attack_flows > 0 && item.most_common_attack !== 'BENIGN'
                          ? item.most_common_attack
                          : 'None (BENIGN)'}
                      </td>
                      <td className="px-3.5 py-3">
                        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          {item.analysis_status}
                        </span>
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            to={`/history/${item.id}`}
                            className="inline-flex items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-[11px] font-medium text-sky-300 transition-colors hover:bg-sky-500/20"
                          >
                            <Eye className="h-3 w-3" />
                            View Details
                          </Link>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({ id: item.id, filename: item.filename })
                            }
                            aria-label={`Delete analysis ${item.id}`}
                            className="inline-flex items-center justify-center rounded-md border border-slate-700/80 bg-slate-900 p-1.5 text-slate-400 transition-colors hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="mt-4 flex flex-col gap-2 border-t border-slate-800/80 pt-4 text-xs sm:flex-row sm:items-center sm:justify-between">
              <p className="text-slate-400 tabular-nums">
                Page <span className="font-mono text-white">{pagination.page}</span> of{' '}
                <span className="font-mono text-white">{pagination.total_pages}</span> ({pagination.total_items}{' '}
                {pagination.total_items === 1 ? 'record' : 'records'})
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="soc-btn-secondary"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.total_pages}
                  onClick={() => setPage((p) => Math.min(pagination.total_pages, p + 1))}
                  className="soc-btn-secondary"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Individual Delete Confirmation */}
      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title={`Delete Analysis #${deleteTarget?.id}?`}
        description={`This will permanently remove the saved summary for "${deleteTarget?.filename}" from the SQLite history database. Trained ML models and project datasets will not be affected.`}
        confirmLabel="Delete Record"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDeleteOne}
      />

      {/* Clear All History Confirmation */}
      <ConfirmDeleteModal
        isOpen={clearAllOpen}
        title="Clear All Analysis History?"
        description={`This will permanently delete all ${aggregates.total_analyses} saved CSV analysis records from SQLite. Trained ML models, evaluation reports, and datasets remain completely untouched.`}
        confirmLabel="Clear All History"
        loading={deleting}
        onCancel={() => setClearAllOpen(false)}
        onConfirm={handleConfirmClearAll}
      />
    </div>
  );
};

