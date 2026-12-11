# Cardly

Cardly ist eine Progressive Web App (PWA) zum Verwalten von **Topps Match Attax** Fußball-Sammelkarten. Rein statisch, ohne Server: die Sammlung liegt nur auf deinem Gerät (IndexedDB), der Kartenkatalog als JSON im Repo.

**App:** https://krix.github.io/cardly/ (nach dem ersten Deployment)

## Auf dem Handy installieren

- **Android (Chrome):** Seite öffnen, Menü ⋮ → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“.
- **iPhone (Safari):** Seite öffnen, Teilen-Symbol → „Zum Home-Bildschirm“.

Danach funktioniert die App auch offline.

## Funktionen

- **Kartenscan:** Foto aufnehmen, die App findet die Karte im Bild, schneidet sie entzerrt aus (OpenCV.js) und erkennt Name und Kartennummer auf dem Gerät (Tesseract.js). Treffer bestätigen, fertig. Der Ausschnitt wird als eigenes Kartenbild gespeichert.
- Optional: schwierige Karten per Gemini erkennen lassen (eigener API-Schlüssel, nur der Kartenausschnitt wird gesendet)
- Katalog: **Match Attax Bundesliga 2025/26** (625 Karten), **Champions League / UEFA Club Competitions 2025/26** (705 Karten) und **2026/27** (559 Karten, Checkliste noch vorläufig) sowie **Topps Bundesliga Flagship 2026/27** (540 Karten, vorläufig)
- Katalog durchsuchen und Karten mit +/− zur Sammlung hinzufügen (Doppelte werden gezählt)
- Sammlung gruppieren (Set, Verein, Kartentyp, Seltenheit) und sortieren (Nummer, Name, Wert)
- Filter „Besitze ich“, „Doppelte“, „Fehlen“ (Fehlliste) und Fortschritt pro Set
- Wert pro Karte: Schätzung nach Seltenheit oder eigener Preis, Gesamtwert der Sammlung
- Sicherung als JSON exportieren und importieren (zusammenführen oder ersetzen)
- Optionaler Gemini-API-Schlüssel, nur lokal gespeichert, nie im Code oder in der Sicherung

## Hinweise zum Scan

- Karte auf einen ruhigen, möglichst dunklen Untergrund legen und von oben fotografieren.
- Beim ersten Scan lädt die App die Bildverarbeitung (ca. 3,4 MB komprimiert) und die Texterkennung (ca. 5 MB). Danach funktioniert der Scan auch offline.
- Nicht enthalten: Parallels (Blue, Green, Gold …), Autogrammkarten und Medal Winner Relics.

## Geplant

- Bildähnlichkeit als zweites Erkennungsmerkmal, auf Basis deiner eigenen Scans.

## Entwicklung

```bash
npm install
npm run dev               # Entwicklungsserver
npm test                  # Tests
npm run validate:catalog  # Katalog prüfen
npm run build:catalog     # Set-JSON aus scripts/data/*.txt erzeugen
npm run build             # Produktions-Build nach dist/
```

Tech: Vite, Svelte 5, vite-plugin-pwa (Workbox), Dexie (IndexedDB), OpenCV.js, Tesseract.js.

Katalogformat: [docs/catalog-format.md](docs/catalog-format.md)

## Deployment

GitHub Actions baut bei jedem Push auf `main` und veröffentlicht auf GitHub Pages (`.github/workflows/deploy.yml`). Einmalig nötig: unter **Settings → Pages → Build and deployment → Source** „GitHub Actions“ auswählen.
