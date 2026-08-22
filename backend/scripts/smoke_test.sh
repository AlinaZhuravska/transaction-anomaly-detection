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
  curl --connect-timeout 1 --max-time 2 -sS "$BASE_URL/health" \
    >/dev/null 2>&1
}

post_json() {
  local endpoint=$1
  local request_file=$2
  local response_file=$3
  local http_code

  http_code="$(
    curl --connect-timeout 3 --max-time 30 -sS \
      -o "$response_file" \
      -w '%{http_code}' \
      -X POST "$BASE_URL$endpoint" \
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
    "$PYTHON_BIN" -m uvicorn app.main:app --host 127.0.0.1 --port 8000
  ) >"$TEMP_DIR/backend.log" 2>&1 &
  SERVER_PID=$!

  for _ in {1..30}; do
    api_ready && break
    sleep 0.5
  done

  api_ready || fail "Backend konnte innerhalb von 15 Sekunden nicht starten"
  ok "Backend wurde gestartet"
fi
ok "Health Check erfolgreich"

# Ohne Eingabe ist das Guthaben null.
# Netto-Cashflow und Puffer werden automatisch berechnet.
cat >"$TEMP_DIR/analysis-request.json" <<'JSON'
{"horizon_days": 90}
JSON

# Prüft, ob der Benutzer ein Guthaben eingeben kann.
cat >"$TEMP_DIR/user-balance-request.json" <<'JSON'
{"horizon_days": 90, "current_balance": 12345}
JSON

step 2 "Echte CSV-Dateien und Transaktionen prüfen"
post_json "/api/v1/analysis" \
  "$TEMP_DIR/analysis-request.json" \
  "$TEMP_DIR/dashboard.json"

post_json "/api/v1/analysis" \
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


def check(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit(f"  ✗ {message}")


def chf(value: float) -> str:
    return f"CHF {value:,.0f}".replace(",", "’")


dashboard_path, user_dashboard_path, scenario_path = sys.argv[1:]
try:
    with open(dashboard_path, encoding="utf-8") as file:
        data = json.load(file)

    with open(user_dashboard_path, encoding="utf-8") as file:
        user_data = json.load(file)

except (OSError, json.JSONDecodeError) as exc:
    raise SystemExit(f"  ✗ Ungültige Dashboard-Antwort: {exc}")

source = data.get("source", {})
loaded_files = set(source.get("files", []))
expected_files = {
    "jeanine_2025_Account1_2025.csv",
    "jeanine_2025_Account3_2025.csv",
}
missing_files = expected_files - loaded_files

check(not missing_files, f"CSV fehlt: {', '.join(sorted(missing_files))}")
check(source.get("rows", 0) > 0, "Keine Transaktionen geladen")
check(bool(source.get("accounts")), "Keine Konten erkannt")

print(f"  ✓ Dateien: {', '.join(sorted(loaded_files))}")
print(f"  ✓ Transaktionen: {source['rows']}")
print(f"  ✓ Konten: {', '.join(source['accounts'])}")
print(f"  ✓ Zeitraum: {source['date_from']} bis {source['date_to']}")

print("\n[3/6] Netto-Cashflow, Guthaben-Eingabe und Puffer prüfen")

check(data.get("company") == "Jeanine", "Unternehmen ist nicht Jeanine")

check(
    isinstance(data.get("net_cashflow"), (int, float)),
    "Netto-Cashflow fehlt",
)

check(
    data.get("available_balance") == 0,
    "Standard-Guthaben ist nicht null",
)

check(
    data.get("balance_source") == "default_zero",
    "Falsche Quelle für das Standard-Guthaben",
)

check(
    user_data.get("available_balance") == 12_345,
    "Benutzer-Guthaben wurde nicht übernommen",
)

check(
    user_data.get("balance_source") == "user_input",
    "Benutzer-Guthaben wurde nicht markiert",
)

check(
    user_data.get("net_cashflow") == data.get("net_cashflow"),
    "Guthaben darf den Netto-Cashflow nicht verändern",
)

check(
    isinstance(data.get("liquidity_buffer"), (int, float)),
    "Liquiditätspuffer fehlt",
)

check(
    data["liquidity_buffer"] >= 0,
    "Liquiditätspuffer ist negativ",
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

print("  ✓ Unternehmen: Jeanine")
print(f"  ✓ Netto-Cashflow: {chf(data['net_cashflow'])}")
print(f"  ✓ Guthaben ohne Eingabe: {chf(data['available_balance'])}")
print(f"  ✓ Test-Guthaben: {chf(user_data['available_balance'])}")
print(f"  ✓ Liquiditätspuffer: {chf(data['liquidity_buffer'])}")
print(f"  ✓ Netto-Cashflow-Formel: {data['net_cashflow_method']}")
print(f"  ✓ Puffer-Formel: {data['buffer_method']}")

print("\n[4/6] 90-Tage-Liquiditätsprognose prüfen")
forecast = data.get("forecast", [])
check(len(forecast) == 90, f"Forecast hat {len(forecast)} statt 90 Werte")

as_of = date.fromisoformat(data["as_of_date"])
for index, point in enumerate(forecast, start=1):
    check(
        date.fromisoformat(point["date"]) == as_of + timedelta(days=index),
        f"Datum {point['date']} ist nicht fortlaufend",
    )
    check(
        all(math.isfinite(point[key]) for key in ("p10", "p50", "p90")),
        f"Ungültiger Prognosewert am {point['date']}",
    )
    check(
        point["p10"] <= point["p50"] <= point["p90"],
        f"P10/P50/P90 am {point['date']} sind inkonsistent",
    )

calculated_shortfall = next(
    (point["date"] for point in forecast if point["p10"] < data["liquidity_buffer"]),
    None,
)
check(
    data.get("earliest_shortfall") == calculated_shortfall,
    "API-Engpass stimmt nicht mit dem Forecast überein",
)

print("  ✓ 90 fortlaufende Prognosewerte")
print("  ✓ P10 ≤ P50 ≤ P90")
print(f"  ✓ Prognoseminimum: {chf(min(point['p10'] for point in forecast))}")
print(f"  ✓ Möglicher Engpass: {calculated_shortfall or 'kein Engpass'}")

print("\n[5/6] Entscheidungsradar prüfen")
decisions = data.get("decisions")
check(isinstance(decisions, list), "Decision Cards fehlen")
check(len(decisions) <= 3, "Mehr als drei Decision Cards erhalten")
check(
    [card.get("rank") for card in decisions] == list(range(1, len(decisions) + 1)),
    "Decision Cards sind nicht korrekt priorisiert",
)

required = (
    "title",
    "risk",
    "impact",
    "cause",
    "confidence_reason",
    "evidence_summary",
    "options",
)
for card in decisions:
    missing = [field for field in required if not card.get(field)]
    check(not missing, f"Card '{card.get('title')}' ohne {', '.join(missing)}")
    check(0 <= card.get("confidence", -1) <= 100, "Ungültige Confidence")

print(f"  ✓ {len(decisions)} Hinweis(e), korrekt priorisiert")
for card in decisions:
    print(f"    {card['rank']}. {card['title']} ({card['confidence']}%)")
if not decisions:
    print("    Keine aktive Decision Card")

income_events = [
    event
    for event in data.get("forecast_events", [])
    if event.get("direction") == "income" and event.get("amount", 0) > 0
]
check(bool(income_events), "Kein regelmässiger Zahlungseingang für What-if erkannt")

# Der grösste Eingang ist relevanter als kleine Rückerstattungen wie H&M.
income_event = max(income_events, key=lambda event: event["amount"])
scenario_request = {
    "as_of_date": data["as_of_date"],
    "horizon_days": 90,
    "current_balance": user_data["available_balance"],
    "liquidity_buffer": data["liquidity_buffer"],
    "income_counterparty": income_event["counterparty"],
    "payment_delay_days": 7,
    "payment_amount": income_event["amount"] + 1_000,
}
with open(scenario_path, "w", encoding="utf-8") as file:
    json.dump(scenario_request, file)

print(f"  ✓ What-if-Zahlung: {income_event['counterparty']} · {chf(income_event['amount'])}")
PY

step 6 "Was-wäre-wenn-Szenario prüfen"
post_json "/api/v1/scenarios/simulate" \
  "$TEMP_DIR/scenario-request.json" \
  "$TEMP_DIR/scenario.json"

"$PYTHON_BIN" - "$TEMP_DIR/scenario.json" <<'PY'
import json
import sys


def check(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit(f"  ✗ {message}")


def chf(value: float) -> str:
    return f"CHF {value:,.0f}".replace(",", "’")


try:
    with open(sys.argv[1], encoding="utf-8") as file:
        result = json.load(file)
except (OSError, json.JSONDecodeError) as exc:
    raise SystemExit(f"  ✗ Ungültige Szenario-Antwort: {exc}")

original = result.get("original_forecast", [])
changed = result.get("scenario_forecast", [])

check(len(original) == 90, "Original-Prognose hat nicht 90 Werte")
check(len(changed) == 90, "Szenario-Prognose hat nicht 90 Werte")
check(bool(result.get("summary")), "Szenario-Zusammenfassung fehlt")
check(isinstance(result.get("buffer_protected"), bool), "Puffer-Status fehlt")
check(
    any(before["p50"] != after["p50"] for before, after in zip(original, changed)),
    "Szenario hat die Prognose nicht verändert",
)

print("  ✓ Szenario hat die Prognose verändert")
print(f"  ✓ Ursprüngliches Minimum: {chf(result['original_minimum_balance'])}")
print(f"  ✓ Neues Minimum: {chf(result['scenario_minimum_balance'])}")
print(f"  ✓ Status: {result['decision_status']}")
print(f"  ✓ {result['summary']}")
PY

echo
echo "${GREEN}${BOLD}╔══════════════════════════════════════════════════════╗${RESET}"
echo "${GREEN}${BOLD}║  ✓ ALLE BACKEND SMOKE-TESTS SIND ERFOLGREICH         ║${RESET}"
echo "${GREEN}${BOLD}╚══════════════════════════════════════════════════════╝${RESET}"
echo