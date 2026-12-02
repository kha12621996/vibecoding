# Platzreservierung – FI-SP (statische Webseite)

Statische Umsetzung des Design-Artefakts „Raumbuchung-FISP“: Arbeitsplatzbuchung für den Standort Fellbach
mit interaktivem Grundriss (2. OG FEL, 3. OG SÜD FEL).

## Funktionen

- **Buchungsübersicht** – Grundriss mit Belegung pro Tag, Zoom, Auslastungsanzeige, Tagesleiste (bis 20 Tage im Voraus)
- **Buchen** – Einzelbuchung oder wöchentliche Serie, Buchung für Kolleg:innen, Konfliktprüfung je Termin
- **Mehrere Plätze buchen** – mehrere freie Plätze im Plan wählen, jedem Platz eine Person zuordnen (z. B. Teamtreffen), einmalig oder wöchentlich
- **Meine Buchungen** – Liste mit „Auf Plan“ und Stornieren (Einzeltermin oder ganze Serie)
- **Mitarbeitende suchen** – nach Name oder Team, inkl. Übersicht „Vor Ort am …“

Die Belegung ist ein Beispieldatenbestand, der deterministisch relativ zum heutigen Datum erzeugt wird.
Buchungen werden nur im Arbeitsspeicher gehalten (kein Backend, keine Persistenz).

## Download

`platzreservierung-fisp.zip` enthält die komplette Webseite zum Entpacken und Öffnen.

## Aufbau

```
index.html            Einstiegsseite
assets/css/style.css  Styles (FI-SP-Farben: #000046, #e22126)
assets/js/app.js      Daten, Zustand, Rendering, Event-Handling (Vanilla JS, keine Abhängigkeiten)
```

Konfiguration: `CONFIG.maxDays` in `assets/js/app.js` (Standard 20 Tage Vorlauf).

## Lokal starten

Kein Build nötig – `index.html` direkt im Browser öffnen oder einen beliebigen statischen Server nutzen:

```bash
python3 -m http.server 8000
```

## Deployment

Funktioniert auf jedem statischen Hosting (GitHub Pages, Netlify, nginx …).
Für GitHub Pages: *Settings → Pages → Deploy from a branch* und den Branch mit Ordner `/` wählen.
