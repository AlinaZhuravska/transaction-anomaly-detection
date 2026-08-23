# HackatoneBern

<div align="center">

# Financial Decision Radar für KMU

um die App zu starten ``` docker compose up --build ```

**Von Transaktionsdaten zu konkreten Liquiditätsentscheidungen**

![Status](https://img.shields.io/badge/Status-MVP--Konzept-FFCC00?style=flat-square&labelColor=1D1D1B)
![Zielgruppe](https://img.shields.io/badge/Zielgruppe-KMU-2E74B5?style=flat-square)
![Prognose](https://img.shields.io/badge/Prognose-30--90_Tage-1F4D78?style=flat-square)
![Output](https://img.shields.io/badge/Output-1--3_Decision_Cards-2E6B4F?style=flat-square)

</div>

---

## Inhaltsübersicht

- [Kurzbeschreibung](#kurzbeschreibung)
- [Mission](#mission)
- [Abgrenzung zu PostFinance-Lösungen](#abgrenzung-zu-postfinance-lösungen)
- [MVP-Umfang](#mvp-umfang)
- [Systemarchitektur](#systemarchitektur)
- [Umsetzungsschritte](#umsetzungsschritte)
- [Tech-Stack](#tech-stack)
- [Erfolgskriterien](#erfolgskriterien)

## Kurzbeschreibung

Der **Financial Decision Radar** analysiert Geschäftstransaktionen, erkennt relevante finanzielle Ereignisse und prognostiziert deren Einfluss auf die Liquidität der nächsten **30 bis 90 Tage**.

> [!IMPORTANT]
> Das System zeigt keine lange Liste von Auffälligkeiten. Es priorisiert höchstens **ein bis drei konkrete Entscheidungen**, die aktuell Aufmerksamkeit benötigen.

```mermaid
flowchart TD
    A[Transaktionen] --> B[Normalisierung]
    B --> C[Finanzereignisse]
    C --> D[Liquiditätsprognose]
    D --> E[Priorisierung]
    E --> F[Entscheidungsoptionen]
```

## Welches Problem löst unser MVP?

Unser MVP zeigt KMU frühzeitig:

- ob das verfügbare Geld in den nächsten 30 bis 90 Tagen möglicherweise nicht ausreicht;
- wann dies passieren könnte;
- welche Einnahmen oder Ausgaben dafür verantwortlich sind;
- welche Handlungsmöglichkeiten geprüft werden können.

Dafür analysiert das System vergangene Transaktionen, erkennt wiederkehrende Zahlungen und berechnet die mögliche zukünftige Entwicklung des Kontostands.

Statt vieler Warnungen zeigt es höchstens drei konkrete Decision Cards mit Ursache, erwarteter Auswirkung und möglichen Optionen.

> Unser MVP zeigt, wann das Geld knapp werden könnte, warum das passiert und was das Unternehmen noch prüfen kann.
## Mission

Kleine Unternehmen sollen frühzeitig verstehen:

- **was** sich finanziell verändert hat;
- **wie** sich die Veränderung auf ihre Liquidität auswirkt;
- **welche Handlungsoptionen** noch zur Verfügung stehen.

## Abgrenzung zu PostFinance-Lösungen

Das **Cash & Multibanking Tool (CMT)** bietet bereits Kontenübersicht, Liquiditätsprognosen, Dashboards und Transaktionssuche. Der Financial Decision Radar ersetzt CMT nicht, sondern ergänzt es um eine **Decision-Intelligence-Schicht**.

| CMT: bestehende Grundlage | Financial Decision Radar: zusätzliche Funktion |
|---|---|
| Konten- und Liquiditätsübersicht | Interpretation finanzieller Ereignisse |
| Liquiditätsprognosen | Priorisierung nach Auswirkung und Dringlichkeit |
| Dashboards und Tabellen | Maximal drei handlungsrelevante Decision Cards |
| Transaktionssuche | Begründung, Confidence Score und Belege |
| Zahlungs- und Datenkanäle | Interaktive Was-wäre-wenn-Szenarien |

> [!NOTE]
> **Positionierung:** Der Radar ist kein weiteres Dashboard. Er macht vorhandene Daten und Prognosen **entscheidungsfähig**.

## MVP-Umfang

- [x] Ein synthetisches KMU
- [x] Zwölf Monate Transaktionshistorie
- [x] Liquiditätsprognose für 30, 60 und 90 Tage
- [x] Maximal drei Entscheidungskarten
- [x] Zwei veränderbare Was-wäre-wenn-Szenarien

### Ereignistypen

1. Ein erwarteter Zahlungseingang fehlt.
2. Eine wiederkehrende Ausgabe steigt.
3. Ein zukünftiger Liquiditätspuffer wird unterschritten.

## Systemarchitektur

The Angular application talks only to the Java API. Spring Boot owns the public
banking contract and sends transaction features to the internal FastAPI model
endpoint. Python returns an explainable anomaly prediction, which Java maps to
the frontend DTOs.

```mermaid
flowchart LR
    A[Angular :4200] -->|/api/v1| B[Spring Boot :8080]
    B -->|POST /predict| C[FastAPI ML :8000]
    C -->|score, level, factors| B
    B -->|banking JSON| A
```

FastAPI remains responsible for model inference and financial forecasting.
Spring Boot is responsible for the customer-facing API, validation, resilience,
and transaction decisions. If the ML service is temporarily unavailable, Java
uses its built-in deterministic fallback analysis so the frontend remains usable.

### Aufbau einer Decision Card

```text
Risiko       → Was kann passieren?
Auswirkung   → Wann und in welcher Höhe?
Ursache      → Welche Ereignisse treiben das Risiko?
Confidence   → Wie sicher ist die Einschätzung?
Belege       → Welche Transaktionen stützen sie?
Optionen     → Was kann der Benutzer noch tun?
```

## Umsetzungsschritte

1. **Datenschema definieren**  
   Transaktions-ID, Konto, Buchungsdatum, Betrag, Währung, Saldo, Gegenpartei, Referenztext und Zahlungsart festlegen.

2. **Testdaten erstellen**  
   Kunden, Lieferanten, Löhne, Steuern, Miete, interne Transfers und Rückerstattungen realistisch simulieren.

3. **Transaktionen normalisieren und klassifizieren**  
   Gegenparteien vereinheitlichen sowie wirtschaftliche Rolle, Wiederholung, Verpflichtungsgrad und Confidence bestimmen.

4. **Finanzereignisse erkennen**  
   Wiederkehrende Muster, fehlende Zahlungen, Betragsänderungen und zeitliche Verschiebungen identifizieren.

5. **Liquidität prognostizieren**  
   Tagesgenaue 30- bis 90-Tage-Prognose mit `p10`-, `p50`- und `p90`-Band berechnen.

6. **Entscheidungen priorisieren**  
   Ereignisse nach Auswirkung, Dringlichkeit, Confidence und Handlungsfähigkeit bewerten.

7. **Decision Cards anzeigen**  
   Risiko, Auswirkung, Ursache, Confidence, Belege und Optionen verständlich darstellen.

8. **Was-wäre-wenn-Szenarien integrieren**  
   Betrag oder Zahlungsdatum ändern und die Prognose sofort neu berechnen.

9. **Demo testen**  
   Normalzustand, Veränderung, zukünftige Auswirkung und Szenario in weniger als drei Minuten zeigen.

## Tech-Stack

| Bereich | Technologie | Zweck |
|---|---|---|
| Data/ML | Python, pandas oder Polars, scikit-learn | Datenverarbeitung, Mustererkennung und Prognose |
| ML API | FastAPI | Interne `/predict`-, Analyse- und Szenario-API |
| Backend | Java 25, Spring Boot | Öffentliche Banking-API und ML-Orchestrierung |
| Datenbank | PostgreSQL | MVP-Speicherung und späterer Pilotbetrieb |
| Frontend | Angular | Interaktive Banking- und Anomalie-Demo |
| Textgenerierung | Regelbasierte Templates | Nachvollziehbare und kontrollierte Decision Cards |

> [!CAUTION]
> Ein LLM darf strukturierte Fakten nur umformulieren. Es darf keine Beträge berechnen, Transaktionen eigenständig klassifizieren oder Handlungsempfehlungen erfinden.

## Erfolgskriterien

- [ ] Höchstens drei aktive Decision Cards
- [ ] Nachvollziehbare Belege und Annahmen für jede Karte
- [ ] Rechnerisch konsistente Prognosen und Szenarien
- [ ] Warnungen erscheinen früh genug, um handeln zu können
- [ ] Vollständige Demo in weniger als drei Minuten
- [ ] Keine automatische Ausführung von Zahlungen oder Finanzierungsentscheidungen

## Wichtige Grenze

> [!WARNING]
> Aus Banktransaktionen kann erkannt werden, dass ein erwarteter Zahlungseingang fehlt. Ohne Rechnungs- oder Buchhaltungsdaten kann jedoch **nicht sicher behauptet werden**, dass eine konkrete Rechnung überfällig ist.

---

<div align="center">

**Kernversprechen:** Weniger Datenrauschen. Mehr Klarheit. Rechtzeitig handeln.

</div>
