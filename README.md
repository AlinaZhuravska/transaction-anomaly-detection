# HackatoneBern

<div align="center">

# Pulse Bank

Pulse Bank ist ein Hackathon-Prototyp zur Erkennung ungewöhnlicher Transaktionen und zur Prognose der Unternehmensliquidität.

Wir starteten mit **Requirements Engineering** und entwickelten anschliessend Low- und High-Fidelity-Prototypen in Figma. Die Demo zeigt eine Anomalie zuerst im Benutzerkonto und danach in der Firmenansicht, wo die verantwortliche Person, Transaktionen und ML-Belege geprüft werden können.

## Technischer Aufbau

Die aktuelle integrierte Demo verwendet eine dreistufige Client-Server-Architektur:

**React/TypeScript-Frontend → FastAPI-REST-API → Analyse- und ML-Module → CSV-Daten**

Das Team entwickelte vier Projektteile parallel mit unterschiedlichen Technologien. Dabei entstanden Komponenten mit React, Angular, Python, Java und FastAPI. Für die gemeinsame Demo wurden sie mit Unterstützung von ChatGPT zusammengeführt.

## Datenanalyse und Modelle

* **Monte-Carlo-Simulation** für Liquiditätsprognosen
* **Isolation Forest, LOF und PCA** für Anomalieerkennung
* **pandas und NumPy** für Datenverarbeitung
* **RobustScaler und Median Imputation**
* **13 Behavioural Features**
* Normalisierte Modell-Scores und erklärbares Ensemble-Ergebnis

Die Resultate werden verständlich und mit Belegen dargestellt. Das System erkennt ungewöhnliches Verhalten, entscheidet aber nicht automatisch über Betrug oder finanzielle Massnahmen. Die Entscheidung bleibt beim Menschen.

## Tech Stack

* **Frontend:** React, TypeScript, Vite und Angular
* **Backend:** Python, Java und FastAPI
* **Data & ML:** pandas, NumPy und scikit-learn
* **Design:** Figma
* **Integration:** REST API und CSV-Verarbeitung

## Links

* [GitHub Repository](https://github.com/AnastasiiaDesiateryk/HackatoneBern/tree/main)
* [Figma Prototype](https://www.figma.com/design/Ya6x87NjBicYPclFYHGsID/Anomaly-Detection?node-id=80-192)


---

<div align="center">

**Kernversprechen:** Weniger Datenrauschen. Mehr Klarheit. Rechtzeitig handeln.

</div>
