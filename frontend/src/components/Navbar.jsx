import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Shield,
  LayoutDashboard,
  ShieldAlert,
  Radio,
  BarChart3,
  Cpu,
  History,
  Info,
  UploadCloud,
  Menu,
  X,
  RefreshCw,
} from 'lucide-react';

export const Navbar = ({
  onOpenUpload,
  isDemoMode,
  healthStatus,
  healthLoading,
  onRefreshHealth,
  sessionFileName,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { path: '/', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/threats', label: 'Threat Detection', icon: ShieldAlert },
    { path: '/traffic', label: 'Traffic Prediction', icon: Radio },
    { path: '/analytics', label: 'Analytics', icon: BarChart3 },
    { path: '/models', label: 'Model Performance', icon: Cpu },
    { path: '/history', label: 'Analysis History', icon: History },
    { path: '/about', label: 'About', icon: Info },
  ];

  const isHealthy = healthStatus?.status === 'ok' && healthStatus?.models_loaded === true;
  const isDegraded = healthStatus && !isHealthy;

  const statusTone = healthLoading
    ? 'border-slate-700 bg-slate-900 text-slate-300'
    : isHealthy
      ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
      : isDegraded
        ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
        : 'border-rose-500/30 bg-rose-500/10 text-rose-300';

  const dotColor = healthLoading
    ? 'bg-slate-400'
    : isHealthy
      ? 'bg-emerald-400'
      : isDegraded
        ? 'bg-amber-400'
        : 'bg-rose-400';

  const statusText = healthLoading
    ? 'Checking...'
    : isHealthy
      ? 'API Online'
      : isDegraded
        ? 'Models Unloaded'
        : 'API Offline';

  const statusTitle = isHealthy
    ? `${healthStatus.feature_count || 46} features ready · ${healthStatus.binary_model} | ${healthStatus.multiclass_model} | ${healthStatus.traffic_forecaster}`
    : 'Click to re-check backend /api/health status';

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-800/90 bg-[#060b14]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-2 px-4 sm:px-6">
        {/* Brand Header */}
        <div className="flex items-center gap-2.5 shrink-0">
          <NavLink to="/" className="flex items-center gap-2.5 group">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-400 transition-colors group-hover:border-sky-400/50 group-hover:bg-sky-500/15">
              <Shield className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-sm font-bold tracking-wider text-white whitespace-nowrap">
                  AEGISNET
                </span>
                {isDemoMode ? (
                  <span className="whitespace-nowrap rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-300">
                    Demo
                  </span>
                ) : (
                  <span
                    title={sessionFileName || 'Uploaded CSV Dataset'}
                    className="hidden sm:inline-block max-w-[110px] truncate rounded border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-cyan-300"
                  >
                    {sessionFileName ? sessionFileName : 'Live CSV'}
                  </span>
                )}
              </div>
              <p className="text-[11px] font-medium text-slate-400 whitespace-nowrap">
                AI SOC Platform
              </p>
            </div>
          </NavLink>
        </div>

        {/* Desktop Navigation Links */}
        <nav aria-label="Primary Navigation" className="hidden xl:flex items-center gap-0.5 min-w-0">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/' && !item.path.startsWith('/history')}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${isActive
                    ? 'border border-sky-500/25 bg-sky-500/10 text-sky-300'
                    : 'border border-transparent text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                  }`
                }
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Action & Status Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onRefreshHealth}
            title={statusTitle}
            className={`hidden sm:inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${statusTone}`}
          >
            <span className={`h-2 w-2 shrink-0 rounded-full ${dotColor}`} />
            <span className="tabular-nums">{statusText}</span>
            {healthLoading && <RefreshCw className="h-3 w-3 shrink-0 animate-spin opacity-75" />}
          </button>

          <button
            type="button"
            onClick={onOpenUpload}
            className="soc-btn-primary shrink-0 whitespace-nowrap"
          >
            <UploadCloud className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Analyze CSV</span>
            <span className="sm:hidden">Upload</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white xl:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Navigation Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-800/90 bg-[#080e1a] px-4 py-3 xl:hidden">
          <nav aria-label="Mobile Navigation" className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-medium transition-colors ${isActive
                      ? 'border border-sky-500/25 bg-sky-500/10 text-sky-300'
                      : 'border border-transparent text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-3 sm:hidden">
            <span className="text-[11px] text-slate-400">System Status</span>
            <button
              type="button"
              onClick={onRefreshHealth}
              className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[11px] font-medium ${statusTone}`}
            >
              <span className={`h-2 w-2 rounded-full ${dotColor}`} />
              <span>{statusText}</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
