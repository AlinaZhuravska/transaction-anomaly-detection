import type {
  DashboardResponse,
  ScenarioRequest,
  ScenarioResponse,
} from "./types";

const API_URL =
  import.meta.env.VITE_API_URL ??
  "http://127.0.0.1:8000/api/v1";

async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`API ${response.status}: ${errorText}`);
  }

  return response.json() as Promise<T>;
}

export function loadAnalysis(
  currentBalance?: number,
): Promise<DashboardResponse> {
  const body: {
    horizon_days: 90;
    current_balance?: number;
  } = {
    horizon_days: 90,
  };

  if (currentBalance !== undefined) {
    body.current_balance = currentBalance;
  }

  return post<DashboardResponse>("/analysis", body);
}

export function runScenario(
  request: ScenarioRequest,
): Promise<ScenarioResponse> {
  return post<ScenarioResponse>("/scenarios/simulate", request);
}
