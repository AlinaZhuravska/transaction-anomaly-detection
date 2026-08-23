# HackatoneBern

<div align="center">

## Technische Informationen für die Jury

### Aktueller Stand des Sourcecodes

* [GitHub Repository](https://github.com/AnastasiiaDesiateryk/HackatoneBern/tree/main)
* [Figma Prototype](https://www.figma.com/design/Ya6x87NjBicYPclFYHGsID/Anomaly-Detection?node-id=80-192)

### Ausgangslage

#### Worauf habt ihr euch fokussiert?

Wir haben uns auf die Datenverarbeitung, die Darstellung der Resultate und die Interaktion mit den Kundinnen und Kunden in einer gemeinsamen Angular-Webanwendung für Privat- und Firmenkunden mit getrennten, rollenbasierten Ansichten fokussiert.

#### Welche technischen Grundsatzentscheide habt ihr gefällt?

Wir haben das Projekt in vier Teile aufgeteilt, wobei jeder von uns seinen Teil mit dem jeweiligen Tech-Stack umgesetzt hat. Am Ende haben wir alles mithilfe von ChatGPT zusammengefügt, um eine Demo zu erstellen. Dadurch konnten wir schneller und unabhängig voneinander arbeiten.

### Technischer Aufbau

Eine dreistufige Client-Server-Architektur:

**React-Frontend → FastAPI-REST-API → ML-Modul + CSV-Daten**

Die ML-Pipeline ist als unabhängiges Modul in das Backend integriert. Dadurch lassen sich später problemlos eine Datenbank oder externe Modelle anbinden.

### Welche Komponenten und Frameworks habt ihr verwendet?

* **Frameworks:** Angular, React, FastAPI, TypeScript und Vite
* **ML-Stack:** Python, pandas, NumPy und scikit-learn
* **ML-Modelle:** Monte Carlo, Isolation Forest, Local Outlier Factor (LOF) und PCA Reconstruction
* **Preprocessing:** RobustScaler, Median Imputation und 13 Behavioural Features
* **API:** FastAPI REST Endpoint `/predict` für die CSV-basierte Anomalieanalyse

### Wozu und wie werden diese eingesetzt?

* **Prototyp:** Figma
* **Frontend:** React, TypeScript, Vite und Angular
* **Backend:** Python, Java und FastAPI

* ML model/ für die zukünftige Modellierung der Datensatz

---

<div align="center">

**Kernversprechen:** Weniger Datenrauschen. Mehr Klarheit. Rechtzeitig handeln.

</div>
