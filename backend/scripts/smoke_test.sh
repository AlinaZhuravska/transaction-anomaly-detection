#!/usr/bin/env bash

# Prüft die wichtigsten Backend-Funktionen mit den echten Jeanine-CSV-Dateien.
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
BASE_URL="${RADAR_BASE_URL:-http://127.0.0.1:8000}"
TEMP_DIR="$(mktemp -d)"
SERVER_PID=""

if [[ -t 1 ]]; then
  GREEN=$'\033[32m'
  RED=$'\033[31m'
  BLUE=$'\033[34m'
  BOLD=$'\033[1m'
  RESET=$'\033[0m'
else
  GREEN=""
  RED=""
  BLUE=""
  BOLD=""
  RESET=""
fi

cleanup() {
  if [[ -n "$SERVER_PID" ]]; then
    kill "$SERVER_PID" 2>/dev/null || true
    wait "$SERVER_PID" 2>/dev/null || true
  fi

  rm -rf "$TEMP_DIR"
}

trap cleanup EXIT

fail() {
  echo
  echo "${RED}${BOLD}✗ SMOKE-TEST FEHLGESCHLAGEN${RESET}"
  echo "  $1"

  if [[ -s "$TEMP_DIR/backend.log" ]]; then
    echo
    echo "  Backend-Ausgabe:"
    sed 's/^/  | /' "$TEMP_DIR/backend.log"
  fi

  exit 1
}

step() {
  echo
  echo "${BLUE}${BOLD}[$1/6] $2${RESET}"
}

ok() {
  echo "  ${GREEN}✓${RESET} $1"
}

api_ready() {
  curl \
    --connect-timeout 1 \
    --max-time 2 \
    -sS \
    "$BASE_URL/health" \
    >/dev/null 2>&1
}

post_json() {
  local endpoint=$1
  local request_file=$2
  local response_file=$3
  local http_code

  http_code="$(
    curl \
      --connect-timeout 3 \
      --max-time 30 \
      -sS \
      -o "$response_file" \
      -w '%{http_code}' \
      -X POST \
      "$BASE_URL$endpoint" \
      -H "Content-Type: application/json" \
      --data-binary "@$request_file"
  )" || fail "API-Aufruf nicht möglich: $endpoint"

  if [[ ! "$http_code" =~ ^2 ]]; then
    echo "  API-Antwort:"
    sed 's/^/  | /' "$response_file"

    fail "$endpoint antwortet mit HTTP $http_code"
  fi
}

if [[ -x "$BACKEND_DIR/.venv/bin/python" ]]; then
  PYTHON_BIN="$BACKEND_DIR/.venv/bin/python"
elif command -v python3 >/dev/null 2>&1; then
  PYTHON_BIN="$(command -v python3)"
else
  fail "Python 3 wurde nicht gefunden"
fi

echo
echo "${BOLD}Financial Decision Radar — Backend Smoke-Test${RESET}"
echo "API: $BASE_URL"

step 1 "Backend prüfen und starten"

if api_ready; then
  ok "Bereits laufendes Backend wird verwendet"
else
  echo "  Backend läuft nicht. Starte Uvicorn ..."

  (
    cd "$BACKEND_DIR"
    "$PYTHON_BIN" \
      -m uvicorn \
      app.main:app \
      --host 127.0.0.1 \
      --port 8000
  ) >"$TEMP_DIR/backend.log" 2>&1 &

  SERVER_PID=$!

  for _ in {1..30}; do
    api_ready && break
    sleep 0.5
  done

  api_ready || fail \
    "Backend konnte innerhalb von 15 Sekunden nicht starten"

  ok "Backend wurde gestartet"
fi

ok "Health Check erfolgreich"

# Ohne Benutzereingabe wird der Netto-Cashflow
# als geschätzter Startwert verwendet.
cat >"$TEMP_DIR/analysis-request.json" <<'JSON'
{
  "horizon_days": 90,
  "account_scope": "all"
}
JSON

# Prüft die Prognose mit einem explizit eingegebenen Guthaben.
cat >"$TEMP_DIR/user-balance-request.json" <<'JSON'
{
  "horizon_days": 90,
  "account_scope": "all",
  "current_balance": 12345
}
JSON

step 2 "Echte CSV-Dateien und Transaktionen prüfen"

post_json \
  "/api/v1/analysis" \
  "$TEMP_DIR/analysis-request.json" \
  "$TEMP_DIR/dashboard.json"

post_json \
  "/api/v1/analysis" \
  "$TEMP_DIR/user-balance-request.json" \
  "$TEMP_DIR/user-dashboard.json"

"$PYTHON_BIN" - \
  "$TEMP_DIR/dashboard.json" \
  "$TEMP_DIR/user-dashboard.json" \
  "$TEMP_DIR/scenario-request.json" <<'PY'
from datetime import date, timedelta
import json
import math
import sys


ALLOWED_EVENT_TYPES = {
    "missing_income",
    "expense_increase",
    "liquidity_risk",
    "duplicate_charge",
    "amount_anomaly",
}

ALLOWED_PRIORITIES = {
    "high",
    "medium",
    "low",
}


def check(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit(f"  ✗ {message}")


def chf(value: float) -> str:
    sign = "-" if value < 0 else ""
    formatted = f"{abs(value):,.0f}".replace(",", "’")
    return f"{sign}CHF {formatted}"


def read_json(path: str, description: str) -> dict:
    try:
        with open(path, encoding="utf-8") as file:
            return json.load(file)
    except (OSError, json.JSONDecodeError) as exc:
        raise SystemExit(
            f"  ✗ Ungültige {description}: {exc}"
        ) from exc


dashboard_path, user_dashboard_path, scenario_path = sys.argv[1:]

data = read_json(
    dashboard_path,
    "Dashboard-Antwort",
)

user_data = read_json(
    user_dashboard_path,
    "Dashboard-Antwort mit Benutzer-Guthaben",
)

source = data.get("source", {})
loaded_files = set(source.get("files", []))
loaded_accounts = set(source.get("accounts", []))

expected_files = {
    "jeanine_2025_Account1_2025.csv",
    "jeanine_2025_Account3_2025.csv",
}

expected_accounts = {
    "Account1",
    "Account3",
}

missing_files = expected_files - loaded_files
missing_accounts = expected_accounts - loaded_accounts

check(
    not missing_files,
    f"CSV fehlt: {', '.join(sorted(missing_files))}",
)

check(
    not missing_accounts,
    f"Konto fehlt: {', '.join(sorted(missing_accounts))}",
)

check(
    source.get("rows", 0) > 0,
    "Keine Transaktionen geladen",
)

check(
    bool(source.get("date_from")),
    "Startdatum der Datenquelle fehlt",
)

check(
    bool(source.get("date_to")),
    "Enddatum der Datenquelle fehlt",
)

print(
    f"  ✓ Dateien: "
    f"{', '.join(sorted(loaded_files))}"
)

print(
    f"  ✓ Transaktionen: "
    f"{source['rows']}"
)

print(
    f"  ✓ Konten: "
    f"{', '.join(sorted(loaded_accounts))}"
)

print(
    f"  ✓ Zeitraum: "
    f"{source['date_from']} bis {source['date_to']}"
)

print(
    "\n[3/6] Netto-Cashflow, Guthaben, Puffer "
    "und Modell prüfen"
)

check(
    data.get("company") == "Jeanine",
    "Unternehmen ist nicht Jeanine",
)

check(
    data.get("account_scope") == "all",
    "Kontobereich ist nicht 'all'",
)

check(
    user_data.get("account_scope") == "all",
    "Kontobereich der Benutzer-Prognose ist nicht 'all'",
)

check(
    isinstance(data.get("net_cashflow"), (int, float)),
    "Netto-Cashflow fehlt",
)

check(
    math.isfinite(data["net_cashflow"]),
    "Netto-Cashflow ist ungültig",
)

check(
    math.isclose(
        data.get("available_balance", float("nan")),
        data["net_cashflow"],
        abs_tol=0.01,
    ),
    (
        "Der geschätzte Startwert entspricht "
        "nicht dem Netto-Cashflow"
    ),
)

check(
    data.get("balance_source")
    == "estimated_from_net_cashflow",
    "Falsche Quelle für den geschätzten Startwert",
)

check(
    math.isclose(
        user_data.get("available_balance", float("nan")),
        12_345,
        abs_tol=0.01,
    ),
    "Benutzer-Guthaben wurde nicht übernommen",
)

check(
    user_data.get("balance_source") == "user_input",
    "Benutzer-Guthaben wurde nicht als Eingabe markiert",
)

check(
    math.isclose(
        user_data.get("net_cashflow", float("nan")),
        data["net_cashflow"],
        abs_tol=0.01,
    ),
    "Benutzer-Guthaben darf den Netto-Cashflow nicht verändern",
)

check(
    isinstance(data.get("liquidity_buffer"), (int, float)),
    "Liquiditätspuffer fehlt",
)

check(
    math.isfinite(data["liquidity_buffer"]),
    "Liquiditätspuffer ist ungültig",
)

check(
    data["liquidity_buffer"] >= 0,
    "Liquiditätspuffer ist negativ",
)

check(
    math.isclose(
        user_data.get("liquidity_buffer", float("nan")),
        data["liquidity_buffer"],
        abs_tol=0.01,
    ),
    "Guthaben-Eingabe darf den Puffer nicht verändern",
)

check(
    data.get("horizon_days") == 90,
    "Horizont ist nicht 90 Tage",
)

check(
    bool(data.get("net_cashflow_method")),
    "Netto-Cashflow-Formel fehlt",
)

check(
    bool(data.get("buffer_method")),
    "Puffer-Formel fehlt",
)

model = data.get("forecast_model", {})

check(
    bool(model.get("name")),
    "Name des Prognosemodells fehlt",
)

check(
    bool(model.get("version")),
    "Version des Prognosemodells fehlt",
)

check(
    isinstance(model.get("simulations"), int)
    and model["simulations"] > 0,
    "Anzahl der Simulationen ist ungültig",
)

check(
    isinstance(model.get("training_rows"), int)
    and model["training_rows"] > 0,
    "Keine Trainingsdaten verwendet",
)

check(
    isinstance(model.get("history_days"), int)
    and model["history_days"] > 0,
    "Historienlänge ist ungültig",
)

check(
    isinstance(model.get("random_seed"), int),
    "Random Seed fehlt",
)

print("  ✓ Unternehmen: Jeanine")
print("  ✓ Kontobereich: private + business")
print(
    f"  ✓ Netto-Cashflow: "
    f"{chf(data['net_cashflow'])}"
)
print(
    f"  ✓ Geschätzter Startwert: "
    f"{chf(data['available_balance'])}"
)
print(
    f"  ✓ Benutzer-Guthaben: "
    f"{chf(user_data['available_balance'])}"
)
print(
    f"  ✓ Liquiditätspuffer: "
    f"{chf(data['liquidity_buffer'])}"
)
print(
    f"  ✓ Prognosemodell: "
    f"{model['name']} {model['version']}"
)
print(
    f"  ✓ Monte-Carlo-Simulationen: "
    f"{model['simulations']}"
)
print(
    f"  ✓ Netto-Cashflow-Formel: "
    f"{data['net_cashflow_method']}"
)
print(
    f"  ✓ Puffer-Formel: "
    f"{data['buffer_method']}"
)

print("\n[4/6] 90-Tage-Liquiditätsprognose prüfen")

forecast = data.get("forecast", [])

check(
    len(forecast) == 90,
    f"Forecast hat {len(forecast)} statt 90 Werte",
)

as_of = date.fromisoformat(data["as_of_date"])

for index, point in enumerate(forecast, start=1):
    check(
        date.fromisoformat(point["date"])
        == as_of + timedelta(days=index),
        f"Datum {point['date']} ist nicht fortlaufend",
    )

    check(
        all(
            isinstance(point.get(key), (int, float))
            and math.isfinite(point[key])
            for key in ("p10", "p50", "p90")
        ),
        f"Ungültiger Prognosewert am {point['date']}",
    )

    check(
        point["p10"] <= point["p50"] <= point["p90"],
        (
            f"P10/P50/P90 am {point['date']} "
            "sind inkonsistent"
        ),
    )

buffer_already_below = (
    data["available_balance"]
    < data["liquidity_buffer"]
)

calculated_shortfall = (
    data["as_of_date"]
    if buffer_already_below
    else next(
        (
            point["date"]
            for point in forecast
            if point["p10"] < data["liquidity_buffer"]
        ),
        None,
    )
)

check(
    data.get("earliest_shortfall")
    == calculated_shortfall,
    "API-Engpass stimmt nicht mit dem Forecast überein",
)

calculated_minimum = min(
    point["p10"]
    for point in forecast
)

check(
    math.isclose(
        data.get("minimum_p10_balance", float("nan")),
        calculated_minimum,
        abs_tol=0.01,
    ),
    "API-Prognoseminimum stimmt nicht mit P10 überein",
)

print("  ✓ 90 fortlaufende Prognosewerte")
print("  ✓ P10 ≤ P50 ≤ P90")
print(
    "  ✓ P10–P90 bildet den zentralen "
    "Monte-Carlo-Prognosebereich"
)
print(
    f"  ✓ Prognoseminimum P10: "
    f"{chf(calculated_minimum)}"
)
print(
    f"  ✓ Engpass-Risiko: "
    f"{calculated_shortfall or 'kein Risiko erkannt'}"
)

print("\n[5/6] Entscheidungsradar und Anomalien prüfen")

decisions = data.get("decisions")

check(
    isinstance(decisions, list),
    "Decision Cards fehlen",
)

check(
    len(decisions) <= 3,
    "Mehr als drei Decision Cards erhalten",
)

check(
    [card.get("rank") for card in decisions]
    == list(range(1, len(decisions) + 1)),
    "Decision Cards sind nicht korrekt priorisiert",
)

check(
    len(
        {
            card.get("id")
            for card in decisions
        }
    ) == len(decisions),
    "Decision Cards enthalten doppelte IDs",
)

required_fields = (
    "id",
    "event_type",
    "priority",
    "status",
    "title",
    "risk",
    "impact",
    "cause",
    "confidence_reason",
    "evidence_summary",
    "options",
)

for card in decisions:
    missing_fields = [
        field
        for field in required_fields
        if not card.get(field)
    ]

    check(
        not missing_fields,
        (
            f"Card '{card.get('title')}' ohne "
            f"{', '.join(missing_fields)}"
        ),
    )

    check(
        card.get("event_type") in ALLOWED_EVENT_TYPES,
        (
            f"Unbekannter Event-Typ: "
            f"{card.get('event_type')}"
        ),
    )

    check(
        card.get("priority") in ALLOWED_PRIORITIES,
        (
            f"Ungültige Priorität: "
            f"{card.get('priority')}"
        ),
    )

    check(
        isinstance(card.get("confidence"), int)
        and 0 <= card["confidence"] <= 100,
        "Ungültige Confidence",
    )

    check(
        isinstance(card.get("evidence"), list),
        "Evidence ist keine Liste",
    )

    check(
        isinstance(card.get("options"), list)
        and bool(card["options"]),
        "Decision Card enthält keine Optionen",
    )

print(
    f"  ✓ {len(decisions)} Hinweis(e), "
    "korrekt priorisiert"
)

for card in decisions:
    print(
        f"    {card['rank']}. "
        f"{card['title']} "
        f"({card['confidence']}%, "
        f"{card['event_type']})"
    )

if not decisions:
    print("    Keine aktive Decision Card")

income_events = [
    event
    for event in data.get("forecast_events", [])
    if event.get("direction") == "income"
    and event.get("amount", 0) > 0
]

check(
    bool(income_events),
    (
        "Kein regelmässiger Zahlungseingang "
        "für What-if erkannt"
    ),
)

income_event = max(
    income_events,
    key=lambda event: event["amount"],
)

scenario_request = {
    "as_of_date": data["as_of_date"],
    "horizon_days": 90,
    "account_scope": "all",
    "current_balance": user_data["available_balance"],
    "liquidity_buffer": data["liquidity_buffer"],
    "income_counterparty": income_event["counterparty"],
    "payment_delay_days": 7,
    "payment_amount": income_event["amount"] + 1_000,
}

with open(
    scenario_path,
    "w",
    encoding="utf-8",
) as file:
    json.dump(scenario_request, file)

print(
    f"  ✓ What-if-Zahlung: "
    f"{income_event['counterparty']} · "
    f"{chf(income_event['amount'])}"
)
PY

step 6 "Was-wäre-wenn-Szenario prüfen"

post_json \
  "/api/v1/scenarios/simulate" \
  "$TEMP_DIR/scenario-request.json" \
  "$TEMP_DIR/scenario.json"

"$PYTHON_BIN" - "$TEMP_DIR/scenario.json" <<'PY'
import json
import math
import sys


def check(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit(f"  ✗ {message}")


def chf(value: float) -> str:
    sign = "-" if value < 0 else ""
    formatted = f"{abs(value):,.0f}".replace(",", "’")
    return f"{sign}CHF {formatted}"


try:
    with open(sys.argv[1], encoding="utf-8") as file:
        result = json.load(file)
except (OSError, json.JSONDecodeError) as exc:
    raise SystemExit(
        f"  ✗ Ungültige Szenario-Antwort: {exc}"
    ) from exc

original = result.get("original_forecast", [])
changed = result.get("scenario_forecast", [])

check(
    len(original) == 90,
    "Original-Prognose hat nicht 90 Werte",
)

check(
    len(changed) == 90,
    "Szenario-Prognose hat nicht 90 Werte",
)

for before, after in zip(original, changed):
    check(
        before["p10"] <= before["p50"] <= before["p90"],
        (
            "P10/P50/P90 der Original-Prognose "
            "sind inkonsistent"
        ),
    )

    check(
        after["p10"] <= after["p50"] <= after["p90"],
        (
            "P10/P50/P90 der Szenario-Prognose "
            "sind inkonsistent"
        ),
    )

check(
    bool(result.get("summary")),
    "Szenario-Zusammenfassung fehlt",
)

check(
    isinstance(result.get("buffer_protected"), bool),
    "Puffer-Status fehlt",
)

check(
    any(
        before["p50"] != after["p50"]
        for before, after in zip(original, changed)
    ),
    "Szenario hat die Prognose nicht verändert",
)

original_minimum = min(
    point["p10"]
    for point in original
)

scenario_minimum = min(
    point["p10"]
    for point in changed
)

check(
    math.isclose(
        result.get("original_minimum_balance", float("nan")),
        original_minimum,
        abs_tol=0.01,
    ),
    "Original-Minimum stimmt nicht mit P10 überein",
)

check(
    math.isclose(
        result.get("scenario_minimum_balance", float("nan")),
        scenario_minimum,
        abs_tol=0.01,
    ),
    "Szenario-Minimum stimmt nicht mit P10 überein",
)

check(
    bool(result.get("decision_status")),
    "Szenario-Status fehlt",
)

print("  ✓ Szenario hat die Prognose verändert")
print(
    f"  ✓ Ursprüngliches Minimum: "
    f"{chf(original_minimum)}"
)
print(
    f"  ✓ Neues Minimum: "
    f"{chf(scenario_minimum)}"
)
print(
    f"  ✓ Status: "
    f"{result['decision_status']}"
)
print(
    f"  ✓ {result['summary']}"
)
PY

echo
echo \
  "${GREEN}${BOLD}"\
"╔══════════════════════════════════════════════════════╗"\
"${RESET}"

echo \
  "${GREEN}${BOLD}"\
"║  ✓ ALLE BACKEND SMOKE-TESTS SIND ERFOLGREICH       ║"\
"${RESET}"

echo \
  "${GREEN}${BOLD}"\
"╚══════════════════════════════════════════════════════╝"\
"${RESET}"

echo

# usage: bash backend/scripts/smoke_test.sh