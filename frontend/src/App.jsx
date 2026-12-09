import React, { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { FileUploadModal } from './components/FileUploadModal';
import { Dashboard } from './pages/Dashboard';
import { ThreatDetection } from './pages/ThreatDetection';
import { TrafficPrediction } from './pages/TrafficPrediction';
import { Analytics } from './pages/Analytics';
import { ModelPerformance } from './pages/ModelPerformance';
import { AnalysisHistory } from './pages/AnalysisHistory';
import { AnalysisDetail } from './pages/AnalysisDetail';
import { About } from './pages/About';
import {
  fetchDashboardSummary,
  fetchHealth,
  fetchTrafficPredict,
} from './services/api';
import { DashboardSkeleton, ToastBanner } from './components/ui/StateViews';
import { AlertCircle, RefreshCw } from 'lucide-react';

export default function App() {
  const [data, setData] = useState(null);
  const [health, setHealth] = useState(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [sessionMeta, setSessionMeta] = useState(null);
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((nextToast) => {
    setToast(nextToast);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const checkHealth = useCallback(async () => {
    setHealthLoading(true);
    try {
      const h = await fetchHealth();
      setHealth(h);
    } catch {
      setHealth(null);
    } finally {
      setHealthLoading(false);
    }
  }, []);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [summaryRes, healthRes, trafficRes] = await Promise.all([
        fetchDashboardSummary(),
        fetchHealth().catch(() => null),
        fetchTrafficPredict().catch(() => null),
      ]);

      setHealth(healthRes);
      setHealthLoading(false);

      // Prefer the full 50-interval time-series ending at current_timestamp when /api/traffic/predict succeeds
      setData({
        ...summaryRes,
        traffic: trafficRes || summaryRes.traffic,
      });
      setSessionMeta(null);
    } catch (err) {
      setError(err.message || 'Failed to connect to AegisNet Backend API Server.');
      setHealthLoading(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAnalysisComplete = (analysisResult, meta) => {
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        cybersecurity: {
          ...analysisResult,
          is_demo: false,
        },
      };
    });
    setSessionMeta(
      meta
        ? {
            ...meta,
            analysisId: analysisResult?.analysis_id || null,
          }
        : null
    );
    setHistoryRefreshKey((k) => k + 1);
    const summary = analysisResult?.summary;
    const savedId = analysisResult?.analysis_id;
    showToast({
      type: 'success',
      title: savedId ? `CSV Analysis #${savedId} Saved` : 'CSV Analysis Complete',
      message: summary
        ? `Analyzed ${summary.total_flows.toLocaleString()} flows (${summary.attack_flows.toLocaleString()} attacks, ${summary.attack_percentage}% threat rate).`
        : 'ML classification results updated.',
    });
  };

  const handleTrafficRefreshed = (forecastRes) => {
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        traffic: forecastRes,
      };
    });
    showToast({
      type: 'info',
      title: 'Traffic Forecast Refreshed',
      message: `Next 1-min predicted volume: ${forecastRes.predicted_traffic_mb} MB/min.`,
    });
  };

  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <div className="flex min-h-screen flex-col text-slate-100">
        <Navbar
          onOpenUpload={() => setIsUploadOpen(true)}
          isDemoMode={data ? data?.cybersecurity?.is_demo : true}
          healthStatus={health}
          healthLoading={healthLoading}
          onRefreshHealth={checkHealth}
          sessionFileName={sessionMeta?.fileName}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {loading ? (
            <DashboardSkeleton />
          ) : error ? (
            <div className="flex min-h-[65vh] items-center justify-center">
              <div className="soc-panel w-full max-w-md rounded-xl border-rose-500/30 p-6 text-center">
                <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-400">
                  <AlertCircle className="h-6 w-6" />
                </div>
                <h2 className="text-base font-semibold text-white">Backend Connection Error</h2>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">{error}</p>
                <p className="mt-2 text-[11px] text-slate-500">
                  Ensure the Flask API server is running on <code className="font-mono text-slate-300">http://127.0.0.1:5000</code>.
                </p>
                <button onClick={loadData} className="soc-btn-primary mt-5">
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry Connection
                </button>
              </div>
            </div>
          ) : (
            <Routes>
              <Route
                path="/"
                element={
                  <Dashboard
                    data={data}
                    health={health}
                    sessionMeta={sessionMeta}
                    historyRefreshKey={historyRefreshKey}
                    onOpenUpload={() => setIsUploadOpen(true)}
                    onResetDemo={loadData}
                    onNotify={showToast}
                  />
                }
              />
              <Route
                path="/threats"
                element={
                  <ThreatDetection
                    data={data}
                    sessionMeta={sessionMeta}
                    onOpenUpload={() => setIsUploadOpen(true)}
                    onNotify={showToast}
                  />
                }
              />
              <Route
                path="/traffic"
                element={
                  <TrafficPrediction
                    data={data}
                    onTrafficRefreshed={handleTrafficRefreshed}
                    onNotify={showToast}
                  />
                }
              />
              <Route
                path="/analytics"
                element={
                  <Analytics
                    data={data}
                    onOpenUpload={() => setIsUploadOpen(true)}
                  />
                }
              />
              <Route path="/models" element={<ModelPerformance />} />
              <Route
                path="/history"
                element={
                  <AnalysisHistory
                    onOpenUpload={() => setIsUploadOpen(true)}
                    onNotify={showToast}
                    historyRefreshKey={historyRefreshKey}
                  />
                }
              />
              <Route
                path="/history/:id"
                element={<AnalysisDetail onNotify={showToast} />}
              />
              <Route path="/about" element={<About />} />
            </Routes>
          )}
        </main>

        <FileUploadModal
          isOpen={isUploadOpen}
          onClose={() => setIsUploadOpen(false)}
          onAnalysisComplete={handleAnalysisComplete}
        />

        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

        <footer className="border-t border-slate-800/80 bg-[#060b14] py-4 text-center text-[11px] text-slate-500">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 sm:flex-row sm:px-6 lg:px-8">
            <p>AegisNet SOC &copy; 2026 — AI Cyber Attack Monitoring & Network Traffic Intelligence</p>
            <p className="font-mono text-[11px] text-slate-500">
              {health?.models_loaded
                ? `${health.binary_model} · ${health.multiclass_model} · ${health.traffic_forecaster}`
                : 'System status synced with /api/health'}
            </p>
          </div>
        </footer>
      </div>
    </BrowserRouter>
  );
}
