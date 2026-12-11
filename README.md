# Cardly

Cardly ist eine Progressive Web App (PWA) zum Verwalten von **Topps Match Attax** Fußball-Sammelkarten. Rein statisch, ohne Server: die Sammlung liegt nur auf deinem Gerät (IndexedDB), der Kartenkatalog als JSON im Repo.

**App:** https://krix.github.io/cardly/ (nach dem ersten Deployment)

## Auf dem Handy installieren

- **Android (Chrome):** Seite öffnen, Menü ⋮ → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“.
- **iPhone (Safari):** Seite öffnen, Teilen-Symbol → „Zum Home-Bildschirm“.

Danach funktioniert die App auch offline.

## Funktionen (Stand Phase 0)

- Katalog durchsuchen und Karten mit +/− zur Sammlung hinzufügen (Doppelte werden gezählt)
- Sammlung gruppieren (Set, Verein, Kartentyp, Seltenheit) und sortieren (Nummer, Name, Wert)
- Filter „Besitze ich“, „Doppelte“, „Fehlen“ (Fehlliste) und Fortschritt pro Set
- Wert pro Karte: Schätzung nach Seltenheit oder eigener Preis, Gesamtwert der Sammlung
- Sicherung als JSON exportieren und importieren (zusammenführen oder ersetzen)
- Optionaler Gemini-API-Schlüssel, nur lokal gespeichert, nie im Code oder in der Sicherung

## Geplant

- **Automatischer Zuschnitt:** Karte im Foto finden und entzerren (OpenCV.js), nur der Zuschnitt geht in die Erkennung.
- **Kartenerkennung:** Bildähnlichkeit plus OCR der Kartennummer auf dem Gerät, Gemini nur als optionaler Fallback.
- **Echte Checkliste** der ersten Saison (aktuell nur ein fiktives Demo-Set).

## Entwicklung

```bash
npm install
npm run dev               # Entwicklungsserver
npm test                  # Tests
npm run validate:catalog  # Katalog prüfen
npm run build             # Produktions-Build nach dist/
```

Tech: Vite, Svelte 5, vite-plugin-pwa (Workbox), Dexie (IndexedDB).

Katalogformat: [docs/catalog-format.md](docs/catalog-format.md)

## Deployment

GitHub Actions baut bei jedem Push auf `main` und veröffentlicht auf GitHub Pages (`.github/workflows/deploy.yml`). Einmalig nötig: unter **Settings → Pages → Build and deployment → Source** „GitHub Actions“ auswählen.
