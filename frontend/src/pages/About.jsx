import React from 'react';
import { Info, Shield, Database, Cpu, Layers, AlertTriangle, Server } from 'lucide-react';
import { SectionHeader } from '../components/ui/StateViews';

export const About = () => {
  const steps = [
    {
      title: 'CIC-IDS2017 Dataset',
      desc: 'Benchmark cybersecurity flow captures (2.83M raw rows across 8 PCAP sessions)',
    },
    {
      title: 'Data Inspection',
      desc: 'Phase 1 audit of duplicates, Inf values, sentinel negatives, and collinearity',
    },
    {
      title: 'Feature Alignment',
      desc: 'Phase 2 selection of 46 numerical flow features and clean median imputation',
    },
    {
      title: 'Level 1 Detection',
      desc: 'Binary BENIGN vs ATTACK classification via LightGBM Gradient Boosting',
    },
    {
      title: 'Level 2 Classification',
      desc: '15-class attack family identification via Balanced Random Forest',
    },
    {
      title: 'Traffic Forecasting',
      desc: '1-minute aggregate byte-volume forecasting via Random Forest Regressor',
    },
    {
      title: 'Flask REST Gateway',
      desc: 'Single-load joblib model server exposing /api/health, /analyze, /traffic, /models',
    },
    {
      title: 'AegisNet SOC UI',
      desc: 'Enterprise React & Recharts monitoring console for threat & traffic visibility',
    },
  ];

  const techStack = [
    { name: 'Python & Flask', role: 'REST API Gateway & CORS Service', icon: Server },
    { name: 'LightGBM & scikit-learn', role: 'Level 1/2 Classification & Regression', icon: Cpu },
    { name: 'pandas & NumPy', role: 'CSV Parsing & Time-Series Feature Vectors', icon: Database },
    { name: 'React 18 & Tailwind CSS', role: 'Responsive Enterprise SOC Interface', icon: Layers },
  ];

  const limitations = [
    'Working Hours Capture Gaps: CIC-IDS2017 raw captures span 08:00–17:00 across weekdays, producing overnight gaps in the time series.',
    'Synthetic Attack Windows: Attack traffic bursts follow scheduled benchmark test scripts rather than organic enterprise traffic patterns.',
    'Derived Session Timestamps: Time-series forecasting uses reconstructed 1-minute intervals from the processed dataset.',
  ];

  return (
    <div className="soc-page-enter space-y-6">
      <SectionHeader
        icon={Info}
        title="About AegisNet SOC Platform"
        subtitle="Architecture, machine learning pipeline, technology stack, and dataset scope"
      />

      {/* Mission */}
      <div className="soc-panel rounded-xl p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-sky-500/25 bg-sky-500/10 text-sky-400">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">Platform Architecture & Scope</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              AegisNet is an end-to-end AI network intelligence and cybersecurity monitoring platform trained on over 2.5 million preprocessed network flows from the benchmark CIC-IDS2017 dataset. It pairs a two-stage cyber attack classification pipeline (Level 1 Binary GBDT + Level 2 Multiclass Random Forest) with a 1-minute network bandwidth volume forecaster.
            </p>
          </div>
        </div>
      </div>

      {/* End-to-End Pipeline */}
      <div className="soc-panel rounded-xl p-5">
        <h2 className="text-sm font-semibold text-white">End-to-End Inference Pipeline</h2>
        <p className="mb-4 text-xs text-slate-400">
          Eight-stage architecture from raw packet flow telemetry to interactive SOC triage
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, idx) => (
            <div key={idx} className="soc-subpanel rounded-xl p-4">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-sky-500/25 bg-sky-500/10 font-mono text-[11px] font-semibold text-sky-300">
                0{idx + 1}
              </span>
              <h3 className="mt-2.5 text-xs font-semibold text-white">{step.title}</h3>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{step.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Tech Stack */}
      <div className="soc-panel rounded-xl p-5">
        <h2 className="mb-4 text-sm font-semibold text-white">Core Technology Stack</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {techStack.map((tech) => {
            const Icon = tech.icon;
            return (
              <div key={tech.name} className="soc-subpanel rounded-xl p-4">
                <Icon className="h-4 w-4 text-cyan-400" />
                <p className="mt-2.5 font-mono text-xs font-semibold text-white">{tech.name}</p>
                <p className="mt-1 text-[11px] text-slate-400">{tech.role}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Dataset Limitations */}
      <div className="soc-panel rounded-xl p-5">
        <div className="mb-3 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-semibold text-white">Known Dataset & Modeling Boundaries</h2>
        </div>
        <ul className="space-y-2 text-xs text-slate-300">
          {limitations.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
              <span className="leading-relaxed">{item}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
