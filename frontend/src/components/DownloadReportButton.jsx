import React, { useState } from 'react';
import { FileDown, Loader2 } from 'lucide-react';
import { downloadHistoryPdfReport, downloadSessionPdfReport } from '../services/api';

export const DownloadReportButton = ({
  analysisId,
  fallbackPayload,
  filenameHint,
  onNotify,
  variant = 'primary',
}) => {
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);

    try {
      let downloadedName;
      if (analysisId) {
        downloadedName = await downloadHistoryPdfReport(
          analysisId,
          filenameHint ? `AegisNet_Report_ID${analysisId}_${filenameHint}.pdf` : undefined
        );
      } else if (fallbackPayload) {
        downloadedName = await downloadSessionPdfReport(fallbackPayload);
      } else {
        throw new Error('No analysis record ID or payload available for PDF generation.');
      }

      if (onNotify) {
        onNotify({
          type: 'success',
          title: 'PDF Security Report Downloaded',
          message: `Saved ${downloadedName}`,
        });
      }
    } catch (err) {
      if (onNotify) {
        onNotify({
          type: 'error',
          title: 'PDF Report Generation Failed',
          message: err.message || 'Unable to generate PDF report.',
        });
      }
    } finally {
      setDownloading(false);
    }
  };

  const btnClass =
    variant === 'secondary'
      ? 'soc-btn-secondary'
      : 'inline-flex items-center justify-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/25 focus:outline-none focus:ring-2 focus:ring-cyan-400/50 disabled:cursor-not-allowed disabled:opacity-50';

  return (
    <button
      type="button"
      onClick={handleDownload}
      disabled={downloading || (!analysisId && !fallbackPayload)}
      className={btnClass}
    >
      {downloading ? (
        <>
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Generating PDF...
        </>
      ) : (
        <>
          <FileDown className="h-3.5 w-3.5" />
          Download PDF Report
        </>
      )}
    </button>
  );
};

