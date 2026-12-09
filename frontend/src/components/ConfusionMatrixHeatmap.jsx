import React, { useMemo, useState } from 'react';

const formatCount = (n) => (typeof n === 'number' ? n.toLocaleString() : '0');

export const BinaryConfusionMatrix = ({ confusionMatrix }) => {
  if (!confusionMatrix || !Array.isArray(confusionMatrix.matrix)) {
    return (
      <div className="rounded-xl border border-dashed border-slate-800 bg-[#080e1a] p-6 text-center text-xs text-slate-400">
        Confusion matrix: <span className="font-semibold text-slate-200">Not available</span>
      </div>
    );
  }

  const labels = confusionMatrix.labels || ['BENIGN', 'ATTACK'];
  const matrix = confusionMatrix.matrix;
  const total = matrix.flat().reduce((acc, v) => acc + v, 0) || 1;
  const tn = matrix[0]?.[0] ?? 0;
  const fp = matrix[0]?.[1] ?? 0;
  const fn = matrix[1]?.[0] ?? 0;
  const tp = matrix[1]?.[1] ?? 0;

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto">
        <div className="min-w-[340px]">
          <div className="mb-2 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Predicted Class
          </div>

          <div className="flex items-stretch gap-2">
            <div className="flex items-center justify-center px-1">
              <span className="-rotate-90 whitespace-nowrap text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Actual Class
              </span>
            </div>

            <div className="flex-1">
              <div className="grid grid-cols-3 gap-2 text-center text-[11px] font-medium text-slate-300 mb-2">
                <div />
                <div className="rounded-md bg-[#080e1a] py-1.5 font-mono text-emerald-300 border border-slate-800">
                  {labels[0]}
                </div>
                <div className="rounded-md bg-[#080e1a] py-1.5 font-mono text-rose-300 border border-slate-800">
                  {labels[1]}
                </div>
              </div>

              {matrix.map((row, rIdx) => {
                const rowSum = row.reduce((a, b) => a + b, 0) || 1;
                return (
                  <div key={labels[rIdx]} className="grid grid-cols-3 gap-2 mb-2">
                    <div className="flex items-center justify-center rounded-md border border-slate-800 bg-[#080e1a] px-2 py-3 font-mono text-[11px] font-medium text-slate-200">
                      {labels[rIdx]}
                    </div>

                    {row.map((val, cIdx) => {
                      const isDiag = rIdx === cIdx;
                      const pctRow = ((val / rowSum) * 100).toFixed(2);
                      const pctTotal = ((val / total) * 100).toFixed(2);
                      const tag =
                        rIdx === 0 && cIdx === 0
                          ? 'True Negative (TN)'
                          : rIdx === 0 && cIdx === 1
                          ? 'False Positive (FP)'
                          : rIdx === 1 && cIdx === 0
                          ? 'False Negative (FN)'
                          : 'True Positive (TP)';

                      return (
                        <div
                          key={`${rIdx}-${cIdx}`}
                          title={`${tag}: ${formatCount(val)} flows (${pctRow}% of actual ${labels[rIdx]})`}
                          className={`rounded-lg border p-3 text-center transition-colors ${
                            isDiag
                              ? 'border-emerald-500/35 bg-emerald-500/15'
                              : cIdx === 0 && rIdx === 1
                              ? 'border-rose-500/40 bg-rose-500/15'
                              : 'border-amber-500/35 bg-amber-500/10'
                          }`}
                        >
                          <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                            {tag.split(' (')[1].replace(')', '')}
                          </p>
                          <p className="mt-1 font-mono text-lg font-semibold text-white tabular-nums">
                            {formatCount(val)}
                          </p>
                          <p className="mt-0.5 font-mono text-[10px] text-slate-300 tabular-nums">
                            {pctRow}% row · {pctTotal}% total
                          </p>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Binary Confusion Matrix Definitions */}
      <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-800/80 bg-[#080e1a] p-3 text-[11px] sm:grid-cols-2">
        <div>
          <span className="font-semibold text-emerald-300">True Negative (TN = {formatCount(tn)}):</span>{' '}
          <span className="text-slate-400">Benign traffic accurately cleared as BENIGN.</span>
        </div>
        <div>
          <span className="font-semibold text-emerald-300">True Positive (TP = {formatCount(tp)}):</span>{' '}
          <span className="text-slate-400">Malicious flows correctly detected as ATTACK.</span>
        </div>
        <div>
          <span className="font-semibold text-amber-300">False Positive (FP = {formatCount(fp)}):</span>{' '}
          <span className="text-slate-400">Benign flows falsely alerted as ATTACK (false alarms).</span>
        </div>
        <div>
          <span className="font-semibold text-rose-300">False Negative (FN = {formatCount(fn)}):</span>{' '}
          <span className="text-slate-400">Actual ATTACK flows missed as BENIGN.</span>
        </div>
      </div>
    </div>
  );
};

export const MulticlassConfusionMatrix = ({ confusionMatrix }) => {
  const [displayMode, setDisplayMode] = useState('counts'); // 'counts' | 'percent'
  const [hoveredCell, setHoveredCell] = useState(null);

  const { labels, matrix, rowTotals } = useMemo(() => {
    const lbls = confusionMatrix?.labels || [];
    const mat = confusionMatrix?.matrix || [];
    const totals = mat.map((row) => row.reduce((a, b) => a + b, 0));
    return { labels: lbls, matrix: mat, rowTotals: totals };
  }, [confusionMatrix]);

  if (!confusionMatrix || !Array.isArray(matrix) || matrix.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-800 bg-[#080e1a] p-6 text-center text-xs text-slate-400">
        Multiclass confusion matrix: <span className="font-semibold text-slate-200">Not available</span>
      </div>
    );
  }

  const getCellStyle = (val, rowTotal, isDiag) => {
    if (val === 0) {
      return { backgroundColor: 'rgba(15, 23, 42, 0.45)', color: '#475569' };
    }
    const ratio = rowTotal > 0 ? val / rowTotal : 0;
    const alpha = Math.max(0.14, Math.min(0.82, Math.sqrt(ratio) * 0.82));
    if (isDiag) {
      return {
        backgroundColor: `rgba(14, 165, 233, ${alpha.toFixed(2)})`,
        color: ratio > 0.45 ? '#f8fafc' : '#e0f2fe',
      };
    }
    return {
      backgroundColor: `rgba(244, 63, 94, ${Math.max(0.16, alpha).toFixed(2)})`,
      color: '#ffe4e6',
    };
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-sky-500/75" /> Diagonal (Correct)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-500/65" /> Off-Diagonal (Misclassified)
          </span>
          <span>Rows = Actual Class · Columns = Predicted Class</span>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#080e1a] p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setDisplayMode('counts')}
            className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
              displayMode === 'counts' ? 'bg-sky-500/20 text-sky-300' : 'text-slate-400 hover:text-white'
            }`}
          >
            Raw Counts
          </button>
          <button
            type="button"
            onClick={() => setDisplayMode('percent')}
            className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
              displayMode === 'percent' ? 'bg-sky-500/20 text-sky-300' : 'text-slate-400 hover:text-white'
            }`}
          >
            Row %
          </button>
        </div>
      </div>

      {/* Hover Inspector Strip */}
      <div className="flex min-h-[32px] items-center rounded-lg border border-slate-800/80 bg-[#080e1a] px-3 py-1.5 text-[11px] text-slate-300">
        {hoveredCell ? (
          <span>
            Actual <strong className="text-white">{hoveredCell.actual}</strong> &rarr; Predicted{' '}
            <strong className="text-cyan-300">{hoveredCell.predicted}</strong>:{' '}
            <span className="font-mono font-semibold text-white tabular-nums">
              {hoveredCell.count.toLocaleString()}
            </span>{' '}
            flows ({hoveredCell.pct}% of actual {hoveredCell.actual})
          </span>
        ) : (
          <span className="text-slate-500">
            Hover any cell in the {labels.length}&times;{labels.length} matrix to inspect exact classification counts and row percentages.
          </span>
        )}
      </div>

      {/* Scrollable Heatmap Grid */}
      <div className="max-h-[540px] overflow-auto rounded-xl border border-slate-800 bg-[#070c17]">
        <table className="border-collapse text-[10px] font-mono">
          <thead className="sticky top-0 z-20 bg-[#0b1220]">
            <tr>
              <th className="sticky left-0 z-30 border-b border-r border-slate-800 bg-[#0b1220] px-2.5 py-2 text-left text-[10px] font-semibold uppercase tracking-wider text-slate-400 min-w-[165px]">
                Actual \ Predicted
              </th>
              {labels.map((colLabel) => (
                <th
                  key={colLabel}
                  title={`Predicted: ${colLabel}`}
                  className="border-b border-r border-slate-800/70 px-1.5 py-2 text-center font-medium text-slate-300 min-w-[68px] max-w-[84px]"
                >
                  <div className="truncate">{colLabel}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.map((row, rIdx) => {
              const rowSum = rowTotals[rIdx] || 0;
              return (
                <tr key={labels[rIdx]}>
                  <th
                    title={`Actual: ${labels[rIdx]} (Support: ${rowSum.toLocaleString()})`}
                    className="sticky left-0 z-10 border-b border-r border-slate-800 bg-[#0b1220] px-2.5 py-1.5 text-left font-medium text-slate-200 whitespace-nowrap"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate max-w-[130px]">{labels[rIdx]}</span>
                      <span className="text-[9px] text-slate-500 tabular-nums">
                        {rowSum.toLocaleString()}
                      </span>
                    </div>
                  </th>
                  {row.map((val, cIdx) => {
                    const isDiag = rIdx === cIdx;
                    const pct = rowSum > 0 ? ((val / rowSum) * 100).toFixed(1) : '0.0';
                    const cellStyle = getCellStyle(val, rowSum, isDiag);
                    return (
                      <td
                        key={`${rIdx}-${cIdx}`}
                        onMouseEnter={() =>
                          setHoveredCell({
                            actual: labels[rIdx],
                            predicted: labels[cIdx],
                            count: val,
                            pct,
                          })
                        }
                        onMouseLeave={() => setHoveredCell(null)}
                        style={cellStyle}
                        className={`border-b border-r border-slate-900/80 px-1.5 py-1.5 text-center tabular-nums cursor-default transition-opacity ${
                          isDiag ? 'font-semibold ring-1 ring-inset ring-sky-400/20' : ''
                        }`}
                      >
                        {displayMode === 'counts'
                          ? val.toLocaleString()
                          : val === 0
                          ? '0'
                          : `${pct}%`}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

