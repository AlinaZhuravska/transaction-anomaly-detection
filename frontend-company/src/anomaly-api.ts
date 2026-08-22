import { anomalyReview, type AnomalyReview } from "./anomaly-data";

const apiBaseUrl = import.meta.env.VITE_ANOMALY_API_BASE_URL?.replace(/\/$/, "");

export const isApiConfigured = Boolean(apiBaseUrl);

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
