## User Flow

### 1. Anmeldung

Der Benutzer meldet sich wie gewohnt bei PostFinance an und öffnet den Financial Decision Radar.

Die Transaktionen seiner Geschäftskonten werden automatisch berücksichtigt. Ein zusätzlicher manueller Datenimport ist nicht notwendig.

> [!NOTE]
> Im Hackathon-MVP wird dieser Ablauf mit einem synthetischen KMU und zwölf Monaten Transaktionsdaten simuliert.

### 2. Laufende Analyse der Transaktionen

Das System analysiert neue und vergangene Transaktionen und erkennt typische Muster:

- regelmässige Kundenzahlungen;
- Löhne, Miete, Steuern und Lieferantenzahlungen;
- steigende oder sinkende wiederkehrende Beträge;
- erwartete Zahlungen, die noch nicht eingegangen sind;
- aussergewöhnliche einmalige Einnahmen oder Ausgaben.

Dabei wird nicht jede ungewöhnliche Transaktion als Warnung angezeigt. Relevant ist eine Veränderung erst dann, wenn sie die zukünftige Entwicklung des verfügbaren Geldes deutlich beeinflussen könnte.

### 3. Erkennung eines relevanten Finanzereignisses

Das System erkennt beispielsweise, dass eine regelmässige Kundenzahlung normalerweise bis zum 25. eines Monats eingeht, im aktuellen Monat jedoch fehlt.

Aus mehreren zusammengehörenden Transaktionen entsteht ein verständliches Finanzereignis:

> **Erwarteter Kundeneingang von CHF 18'000 ist bisher nicht erfolgt.**

### 4. Berechnung der zukünftigen Entwicklung

Nach einem erkannten Finanzereignis berechnet das System den erwarteten Kontostand für die nächsten 30 bis 90 Tage.

Dabei berücksichtigt es:

- den aktuellen Kontostand;
- erwartete Einnahmen;
- wiederkehrende Ausgaben;
- bekannte zukünftige Zahlungen;
- erkannte Veränderungen;
- die Unsicherheit der Prognose.

Wenn das verfügbare Geld möglicherweise nicht ausreicht, bestimmt das System:

- wann dies passieren könnte;
- welcher Betrag voraussichtlich fehlen würde;
- welche Einnahmen oder Ausgaben hauptsächlich dafür verantwortlich sind.

### 5. Anzeige einer Decision Card

Der Benutzer sieht auf dem Dashboard höchstens drei priorisierte Decision Cards.

Eine Decision Card kann beispielsweise so aussehen:

> **Das verfügbare Geld könnte ab dem 18. September nicht mehr für alle erwarteten Zahlungen ausreichen.**
>
> **Mögliche Ursache:** Ein regelmässiger Kundeneingang von CHF 18'000 ist noch nicht erfolgt.
>
> **Erwartete Auswirkung:** Der Kontostand könnte auf ungefähr CHF −4'500 fallen.
>
> **Confidence:** 82 %

Die Karte zeigt:

- was sich verändert hat;
- wann die Auswirkung erwartet wird;
- welche Transaktionen dafür relevant sind;
- wie sicher die Einschätzung ist;
- welche Optionen geprüft werden können.

### 6. Erklärung und grafische Darstellung

Der Benutzer kann die Decision Card öffnen und erhält eine detaillierte Ansicht.

Der Graph zeigt:

- den bisherigen Kontostand;
- die erwartete Entwicklung für 30 bis 90 Tage;
- einen Prognosebereich für mögliche Abweichungen;
- die Nulllinie oder einen definierten Mindestbetrag;
- wichtige zukünftige Einnahmen und Ausgaben;
- den Zeitpunkt, an dem das Geld möglicherweise nicht mehr ausreicht.

```mermaid
flowchart TD
    A["PostFinance-Konto"] --> B["Neue Transaktionen"]
    B --> C["Muster und Veränderungen erkennen"]
    C --> D["Zukünftigen Kontostand berechnen"]
    D --> E{"Relevante Auswirkung?"}
    E -- Nein --> B
    E -- Ja --> F["Decision Card anzeigen"]
    F --> G["Ursache und Prognose erklären"]
    G --> H["Szenarien vergleichen"]
```

### 7. Was-wäre-wenn-Szenarien

Der Benutzer kann mögliche Veränderungen simulieren, zum Beispiel:

- Was passiert, wenn der Kunde sieben Tage später bezahlt?
- Was passiert, wenn eine Lieferantenzahlung verschoben wird?
- Was passiert, wenn eine geplante Ausgabe reduziert wird?

Nach jeder Änderung wird der Graph sofort neu berechnet. Der Benutzer sieht direkt, wie sich das Szenario auf den zukünftigen Kontostand auswirken könnte.

### 8. Entscheidung durch den Benutzer

Das System zeigt mögliche Auswirkungen und Optionen, trifft aber keine Entscheidung für den Benutzer.

Es führt insbesondere keine Zahlungen aus, verschiebt keine Verpflichtungen automatisch und entscheidet nicht über eine Finanzierung.

```text
Transaktionen
→ relevantes Finanzereignis
→ zukünftige Auswirkung
→ verständliche Erklärung
→ mögliche Handlungsoptionen
→ Entscheidung durch den Benutzer
```

### 9. Aktualisierung

Sobald neue Transaktionen eingehen, wird die Situation erneut bewertet.

Wenn beispielsweise die erwartete Kundenzahlung eingeht, aktualisiert das System:

- die Prognose;
- den Graphen;
- die Decision Card;
- die Priorität der übrigen Ereignisse.

Eine nicht mehr relevante Decision Card wird automatisch geschlossen oder als erledigt markiert.
