# Financial Decision Radar mit Docker starten

## Voraussetzungen

- Docker Desktop oder Docker Engine mit Docker Compose
- Die beiden Jeanine-CSV-Dateien liegen in `backend/data/`
- `frontend/package.json` und der zugehörige Lockfile sind im Repository

## Start

Im Hauptverzeichnis des Projekts genau einen Befehl ausführen:

```bash
docker compose up --build
```

Danach sind folgende Adressen verfügbar:

- Anwendung: http://localhost:5173
- API-Dokumentation: http://localhost:8000/docs
- Health Check: http://localhost:8000/health

Die Anwendung mit `Ctrl+C` stoppen. Container und Netzwerk vollständig entfernen:

```bash
docker compose down
```

Nach Änderungen am Code erneut starten:

```bash
docker compose up --build
```
