const API_BASE_URL = 'http://127.0.0.1:5000/api';

const parseJsonSafely = async (response, defaultErrMsg) => {
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok) {
    throw new Error(data?.error || `${defaultErrMsg} (HTTP ${response.status})`);
  }
  return data;
};

export const fetchHealth = async () => {
  const response = await fetch(`${API_BASE_URL}/health`);
  return parseJsonSafely(response, 'Health check failed');
};

export const fetchDashboardSummary = async () => {
  const response = await fetch(`${API_BASE_URL}/dashboard/summary`);
  return parseJsonSafely(response, 'Failed to load dashboard summary');
};

export const fetchTrafficPredict = async () => {
  const response = await fetch(`${API_BASE_URL}/traffic/predict`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  });
  return parseJsonSafely(response, 'Failed to fetch traffic forecast');
};

export const fetchModelsInfo = async () => {
  const response = await fetch(`${API_BASE_URL}/models`);
  return parseJsonSafely(response, 'Failed to fetch model metadata');
};

export const fetchModelsEvaluation = async () => {
  const response = await fetch(`${API_BASE_URL}/models/evaluation`);
  return parseJsonSafely(response, 'Failed to fetch model evaluation report');
};

export const uploadAndAnalyzeCSV = async (file) => {
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(`${API_BASE_URL}/analyze`, {
    method: 'POST',
    body: formData
  });

  return parseJsonSafely(response, 'CSV analysis failed');
};

export const fetchHistory = async (params = {}) => {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      qs.set(key, String(val).trim());
    }
  });
  const query = qs.toString();
  const response = await fetch(`${API_BASE_URL}/history${query ? `?${query}` : ''}`);
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'Failed to fetch analysis history');
  }
  return data;
};

export const fetchHistoryDetail = async (id) => {
  const response = await fetch(`${API_BASE_URL}/history/${encodeURIComponent(id)}`);
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || `Failed to load analysis #${id}`);
  }
  return data;
};

export const deleteHistoryRecord = async (id) => {
  const response = await fetch(`${API_BASE_URL}/history/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || `Failed to delete analysis #${id}`);
  }
  return data;
};

export const clearAllHistory = async () => {
  const response = await fetch(`${API_BASE_URL}/history?confirm=true`, {
    method: 'DELETE',
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'Failed to clear analysis history');
  }
  return data;
};

const triggerBlobDownload = async (response, fallbackFilename) => {
  if (!response.ok) {
    let errMsg = 'Failed to generate PDF security report';
    try {
      const errData = await response.json();
      if (errData?.error) errMsg = errData.error;
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(errMsg);
  }

  const disposition = response.headers.get('Content-Disposition') || '';
  const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  const stdMatch = disposition.match(/filename="?([^";]+)"?/i);
  const resolvedName = utf8Match?.[1]
    ? decodeURIComponent(utf8Match[1])
    : stdMatch?.[1] || fallbackFilename;

  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = resolvedName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
  return resolvedName;
};

export const downloadHistoryPdfReport = async (id, fallbackFilename = `AegisNet_Report_ID${id}.pdf`) => {
  const response = await fetch(`${API_BASE_URL}/history/${encodeURIComponent(id)}/report`);
  return triggerBlobDownload(response, fallbackFilename);
};

export const downloadSessionPdfReport = async (payload, fallbackFilename = 'AegisNet_Security_Report.pdf') => {
  const response = await fetch(`${API_BASE_URL}/report/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return triggerBlobDownload(response, fallbackFilename);
};
