import type {
  AnalysisRequest,
  DashboardResponse,
  ScenarioRequest,
  ScenarioResponse,
} from "./types";


const DEFAULT_API_URL = "http://127.0.0.1:8000/api/v1";

const API_URL = (
  import.meta.env.VITE_API_URL?.trim() || DEFAULT_API_URL
).replace(/\/+$/, "");

const REQUEST_TIMEOUT_MS = 30_000;


export class RadarApiError extends Error {
  readonly status: number;
  readonly details: unknown;

  constructor(
    message: string,
    status: number,
    details?: unknown,
  ) {
    super(message);
    this.name = "RadarApiError";
    this.status = status;
    this.details = details;
  }
}


async function readErrorResponse(
  response: Response,
): Promise<{
  message: string;
  details: unknown;
}> {
  const responseText = await response.text();

  if (!responseText) {
    return {
      message: `API-Anfrage fehlgeschlagen: HTTP ${response.status}`,
      details: null,
    };
  }

  try {
    const parsed = JSON.parse(responseText) as {
      detail?: string | unknown;
      message?: string;
    };

    if (typeof parsed.detail === "string") {
      return {
        message: parsed.detail,
        details: parsed,
      };
    }

    if (typeof parsed.message === "string") {
      return {
        message: parsed.message,
        details: parsed,
      };
    }

    return {
      message: `API-Anfrage fehlgeschlagen: HTTP ${response.status}`,
      details: parsed,
    };
  } catch {
    return {
      message: responseText,
      details: responseText,
    };
  }
}


async function post<T>(
  path: string,
  body: unknown,
): Promise<T> {
  const controller = new AbortController();

  const timeout = window.setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT_MS,
  );

  try {
    const response = await fetch(
      `${API_URL}${path}`,
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      },
    );

    if (!response.ok) {
      const error = await readErrorResponse(response);

      throw new RadarApiError(
        error.message,
        response.status,
        error.details,
      );
    }

    return (await response.json()) as T;
  } catch (error) {
    if (
      error instanceof DOMException
      && error.name === "AbortError"
    ) {
      throw new Error(
        "Das Backend antwortet nicht innerhalb von 30 Sekunden.",
      );
    }

    if (error instanceof RadarApiError) {
      throw error;
    }

    if (error instanceof TypeError) {
      throw new Error(
        `Keine Verbindung zum Backend unter ${API_URL}.`,
      );
    }

    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}


export function loadAnalysis(
  request: AnalysisRequest = {},
): Promise<DashboardResponse> {
  return post<DashboardResponse>(
    "/analysis",
    {
      horizon_days: request.horizon_days ?? 90,
      account_scope: request.account_scope ?? "all",

      ...(request.as_of_date !== undefined
        ? { as_of_date: request.as_of_date }
        : {}),

      ...(request.current_balance !== undefined
        ? { current_balance: request.current_balance }
        : {}),

      ...(request.liquidity_buffer !== undefined
        ? { liquidity_buffer: request.liquidity_buffer }
        : {}),
    },
  );
}


export function runScenario(
  request: ScenarioRequest,
): Promise<ScenarioResponse> {
  return post<ScenarioResponse>(
    "/scenarios/simulate",
    {
      ...request,
      horizon_days: request.horizon_days ?? 90,
      account_scope: request.account_scope ?? "all",
    },
  );
}