import React from 'react';
import { AlertCircle, CheckCircle2, Info, Inbox, RefreshCw, X } from 'lucide-react';

export const SkeletonBlock = ({ className = 'h-4 w-full' }) => (
  <div className={`animate-pulse rounded bg-slate-800/80 ${className}`} />
);

export const DashboardSkeleton = () => (
  <div className="space-y-6">
    <div className="soc-panel rounded-xl p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <SkeletonBlock className="h-6 w-64" />
          <SkeletonBlock className="h-3.5 w-80 max-w-full" />
        </div>
        <SkeletonBlock className="h-9 w-36 rounded-lg" />
      </div>
    </div>

    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {Array.from({ length: 5 }).map((_, idx) => (
        <div key={idx} className="soc-panel rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <SkeletonBlock className="h-3 w-24" />
            <SkeletonBlock className="h-8 w-8 rounded-lg" />
          </div>
          <SkeletonBlock className="h-7 w-28" />
          <SkeletonBlock className="h-3 w-36" />
        </div>
      ))}
    </div>

    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <div className="soc-panel rounded-xl p-5 space-y-4">
        <SkeletonBlock className="h-4 w-40" />
        <SkeletonBlock className="h-56 w-full rounded-lg" />
      </div>
      <div className="soc-panel rounded-xl p-5 lg:col-span-2 space-y-4">
        <SkeletonBlock className="h-4 w-48" />
        <SkeletonBlock className="h-56 w-full rounded-lg" />
      </div>
    </div>
  </div>
);

export const EmptyState = ({
  icon: Icon = Inbox,
  title = 'No data available',
  description = 'Run an analysis or adjust your filters to view telemetry.',
  actionLabel,
  onAction,
  compact = false,
}) => (
  <div
    className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-[#080e1a]/70 text-center ${
      compact ? 'px-4 py-8' : 'px-6 py-12'
    }`}
  >
    <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-400">
      <Icon className="h-5 w-5" />
    </div>
    <h4 className="mt-3 text-sm font-semibold text-slate-200">{title}</h4>
    <p className="mt-1 max-w-md text-xs text-slate-400">{description}</p>
    {actionLabel && onAction && (
      <button onClick={onAction} className="soc-btn-secondary mt-4">
        {actionLabel}
      </button>
    )}
  </div>
);

export const ErrorBanner = ({ title = 'Error', message, onRetry }) => (
  <div className="flex flex-col gap-3 rounded-xl border border-rose-500/30 bg-rose-950/20 p-4 text-xs sm:flex-row sm:items-center sm:justify-between">
    <div className="flex items-start gap-2.5">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
      <div>
        <p className="font-semibold text-rose-200">{title}</p>
        <p className="mt-0.5 text-rose-300/90">{message}</p>
      </div>
    </div>
    {onRetry && (
      <button onClick={onRetry} className="soc-btn-secondary shrink-0 self-start sm:self-center">
        <RefreshCw className="h-3.5 w-3.5" />
        Retry
      </button>
    )}
  </div>
);

export const SectionHeader = ({ icon: Icon, title, subtitle, badge, action }) => (
  <div className="soc-panel rounded-xl px-5 py-4">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        {Icon && (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-sky-500/20 bg-sky-500/10 text-sky-400">
            <Icon className="h-5 w-5" />
          </div>
        )}
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-semibold tracking-tight text-white sm:text-xl">{title}</h1>
            {badge}
          </div>
          {subtitle && <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="flex items-center gap-2 self-start sm:self-center">{action}</div>}
    </div>
  </div>
);

export const RiskBadge = ({ level }) => {
  const normalized = (level || '').toLowerCase();
  const styles =
    normalized === 'critical' || normalized === 'high'
      ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
      : normalized === 'medium'
      ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
      : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300';

  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${styles}`}>
      {level}
    </span>
  );
};

export const ToastBanner = ({ toast, onDismiss }) => {
  if (!toast) return null;

  const isError = toast.type === 'error';
  const isInfo = toast.type === 'info';

  return (
    <div className="fixed bottom-4 right-4 z-50 w-full max-w-sm px-4 sm:px-0">
      <div
        className={`flex items-start gap-3 rounded-xl border p-3.5 shadow-xl backdrop-blur-md ${
          isError
            ? 'border-rose-500/40 bg-slate-900/95 text-rose-200'
            : isInfo
            ? 'border-sky-500/40 bg-slate-900/95 text-sky-100'
            : 'border-emerald-500/40 bg-slate-900/95 text-emerald-100'
        }`}
      >
        {isError ? (
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
        ) : isInfo ? (
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
        ) : (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
        )}
        <div className="min-w-0 flex-1 text-xs">
          <p className="font-semibold text-white">{toast.title}</p>
          {toast.message && <p className="mt-0.5 text-slate-300">{toast.message}</p>}
        </div>
        <button
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};

