import { anomalyReview, type AnomalyReview, type MlAnalysisResponse } from "./anomaly-data";

const apiBaseUrl = import.meta.env.VITE_ANOMALY_API_BASE_URL?.replace(/\/$/, "");
const mlApiBaseUrl = (import.meta.env.VITE_ML_API_BASE_URL ?? "http://localhost:8000").replace(/\/$/, "");

export const isApiConfigured = Boolean(apiBaseUrl);

export async function predictAccountCsv(file: File): Promise<MlAnalysisResponse> {
  const body = new FormData();
  body.append("file", file);

  const response = await fetch(`${mlApiBaseUrl}/predict`, {
    method: "POST",
    body,
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Analysis failed with status ${response.status}`);
  }

  return (await response.json()) as MlAnalysisResponse;
}

export async function loadDefaultAnalysis(): Promise<AnomalyReview> {
  if (!apiBaseUrl) {
    return anomalyReview;
  }

  const response = await fetch(`${apiBaseUrl}/api/anomalies/default`);
  if (!response.ok) {
    throw new Error(`Default analysis failed with status ${response.status}`);
  }

  return (await response.json()) as AnomalyReview;
}

export async function analyzeAccountCsv(file: File): Promise<AnomalyReview> {
  if (!apiBaseUrl) {
    await new Promise((resolve) => setTimeout(resolve, 650));
    return {
      ...anomalyReview,
      dataset: { ...anomalyReview.dataset, fileName: file.name },
    };
  }

  const body = new FormData();
  body.append("file", file);

  const response = await fetch(`${apiBaseUrl}/api/anomalies/upload`, {
    method: "POST",
    body,
  });

  if (!response.ok) {
    throw new Error(`Analysis failed with status ${response.status}`);
  }

  return (await response.json()) as AnomalyReview;
}
