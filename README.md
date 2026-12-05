# Cardly

Cardly ist eine installierbare Web-App (PWA) für Fußball-Sammelkarten. Du fotografierst eine Karte, prüfst die per Vision-LLM erkannten Daten und siehst anschließend einen geschätzten Marktwert mit Median, Spanne, Verkaufsanzahl und transparenter Quellenangabe. Die Sammlung liegt lokal im Browser – ohne Konto, ohne Cloud-Zwang.

> **Wichtig:** Cardly liefert Schätzungen, keine Gutachten. Zustand, professionelles Grading, Sprache, Variante und aktuelle Nachfrage können den tatsächlichen Preis stark verändern.

---

## Funktionen

- **Scan per Kamera oder Galerie** mit 5:7-Kartenformat-Overlay, clientseitiger Verkleinerung auf max. 1600 px und JPEG-Kompression.
- **Vision-Erkennung** von Spieler, Verein, Hersteller, Serie, Saison, Kartennummer, Variante, Sprache, Zustand (1–10) und Grading.
- **Editierbares Bestätigungsformular** mit Unsicherheits-Markierungen pro Feld, bevor Preise abgefragt werden.
- **Preisbericht** mit Median, Durchschnitt, Min/Max, 30/90-Tage-Fenster, Preisen je Zustand, Verkaufsbeispielen und Quellenlink.
- **Robuste Statistik**: IQR-Ausreißerfilter mit MAD-Fallback, Quartile und Konfidenzeinstufung.
- **Lokale Sammlung** in IndexedDB inkl. Bild, Notizen, Gesamtwert, Suche, Filter, Sortierung und CSV-Export.
- **Preisentwicklung** als Liniendiagramm bei erneutem Scan derselben Karte.
- **PWA** mit Offline-Zugriff auf die Sammlung, Installationshinweis für iOS/Android und Update-Prompt.
- **Deutsch als Standard, Englisch vorbereitet**, Dark Mode, mobile-first, WCAG-AA-orientiert.
- **Demo-Modus**: Ohne API-Keys läuft die App vollständig mit klar gekennzeichneten Demo-Erkennungen und Demo-Preisen.

---

## Schnellstart

Voraussetzungen:

- Node.js **22 LTS oder 24 LTS** (empfohlen). Node 25 funktioniert, Vitest 5 meldet dafür aber eine Engine-Warnung.
- npm 10+

```bash
npm install
cp .env.example .env      # Windows: copy .env.example .env
npm run dev
```

- Web-App: <http://localhost:5173>
- API: <http://localhost:8787>
- Health-Check: <http://localhost:8787/api/health>

`npm run dev` startet API und Vite parallel. Vite proxyt `/api` nach `http://localhost:8787`.

### Produktions-Build

```bash
npm run build
npm start
```

`npm start` setzt `NODE_ENV=production` und serviert `dist/` sowie die API gemeinsam auf Port `8787`.

---

## Umgebungsvariablen

Alle Variablen sind optional; ohne sie startet Cardly im Demo-Modus.

| Variable | Standard | Beschreibung |
| --- | --- | --- |
| `PORT` | `8787` | Port des Express-Servers. |
| `NODE_ENV` | `development` | `production` aktiviert Static-Serving und Trust-Proxy. |
| `VISION_PROVIDER` | `auto` | `auto`, `anthropic` oder `gemini`. `auto` nutzt Anthropic, sonst Gemini, sonst Demo. |
| `ANTHROPIC_API_KEY` | – | Aktiviert die Bilderkennung über Anthropic. |
| `VISION_MODEL` | `claude-sonnet-4-5` | Anthropic-Vision-Modell. |
| `GEMINI_API_KEY` | – | Aktiviert die Bilderkennung über Google Gemini. |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Gemini-Vision-Modell. |
| `PRICE_PROVIDER` | `auto` | `auto`, `demo` oder `ebay`. |
| `EBAY_CLIENT_ID` / `EBAY_CLIENT_SECRET` | – | eBay-OAuth-App-Credentials. |
| `EBAY_MARKETPLACE_ID` | `EBAY_DE` | Marktplatz für Marketplace Insights. |
| `EBAY_OAUTH_SCOPE` | Marketplace-Insights-Scope | OAuth-Scope. |
| `EBAY_API_BASE` | `https://api.ebay.com` | API-Basis-URL. |
| `PRICE_CACHE_TTL_SECONDS` | `86400` | Preiscache-TTL (24 h). |
| `PRICE_CACHE_STALE_SECONDS` | `604800` | Maximales Alter für Stale-Fallback (7 Tage). |
| `RATE_LIMIT_MAX` | `60` | Requests pro Fenster und IP. |
| `RATE_LIMIT_WINDOW_MINUTES` | `15` | Länge des Rate-Limit-Fensters. |
| `CORS_ORIGIN` | – | Kommagetrennte erlaubte Origins, nur bei getrenntem Frontend/API-Hosting nötig. |
| `VITE_API_BASE_URL` | – | Absolute API-Origin (z. B. `https://api.example.com`); leer = gleiche Origin. |
| `VITE_STATIC_DEMO` | – | `true` führt Erkennung und Preise rein im Browser mit klar markierten Demo-Daten aus (z. B. GitHub Pages). |
| `BASE_PATH` | `/` | Build-time Basis-Pfad der App, z. B. `/cardly/` für eine GitHub-Pages-Projektseite. |

### Demo-Modus

- Ohne Vision-API-Key (`ANTHROPIC_API_KEY` bzw. `GEMINI_API_KEY`) liefert `/api/identify` eine von vier deterministischen Beispielkarten. Die App markiert das u. a. im Scan, im Formular und im Preisbericht.
- Ohne eBay-Credentials liefert `/api/price` deterministische synthetische Verkaufsdaten mit `isDemo: true`.
- Mit `PRICE_PROVIDER=auto` und gesetzten eBay-Credentials wird eBay verwendet; schlägt der Aufruf fehl, fällt die App auf klar gekennzeichnete Demo-Daten zurück.

### Bilderkennung mit eigenem API-Key

Es gibt zwei Wege – je nachdem, ob die Cardly-API erreichbar ist:

**1. Eigener Gemini-Key in der App (auch auf GitHub Pages).** Unter **Einstellungen → Eigene Bilderkennung** lässt sich ein Gemini-API-Key hinterlegen. Er bleibt im `localStorage` des Browsers, wird nur für die Bilderkennung direkt an die Google Generative Language API gesendet und hat Vorrang vor Server-Erkennung und Demo. Das ist der einzige Weg, auf rein statischem Hosting echte Erkennung zu nutzen. Preisabfragen benötigen weiterhin die Cardly-API; auf GitHub Pages bleiben sie im Demo-Modus. Der Key liegt unverschlüsselt auf dem Gerät: eigenen, eingeschränkten Key verwenden und nicht auf gemeinsam genutzten Geräten speichern.

**2. Server-Key für gehostete API.** Für alle Nutzer ohne eigenen Key gehört der Key in die Server-Umgebung: lokal in `.env`, beim Hosting in den Environment-Variablen (Render/Railway/Fly.io/Docker) – **nie** im PWA-Build oder im Repository.

```bash
# Google Gemini
GEMINI_API_KEY=dein-key
VISION_PROVIDER=gemini
# optional: GEMINI_MODEL=gemini-2.5-flash
```

Alternativ Anthropic mit `ANTHROPIC_API_KEY` und `VISION_PROVIDER=anthropic`. Ohne `VISION_PROVIDER` (`auto`) gewinnt Anthropic, sofern gesetzt, danach Gemini, sonst Demo. Nach dem Ändern den Server neu starten; `/api/health` zeigt den aktiven Provider und das Modell.

### eBay Marketplace Insights

Die Preisabfrage nutzt ausschließlich die offizielle **eBay Marketplace Insights API**. Der Zugang ist genehmigungspflichtig und muss im eBay Developer Program beantragt werden. Cardly betreibt **kein Scraping**.

### Cardmarket

Cardmarket wird bewusst **nicht** gescrapt. Eine Anbindung ist nur mit offiziellem Partnerzugang und dokumentierten Verkaufsdaten-Endpunkten vorgesehen; aktuell nicht implementiert.

---

## Architektur

```
cardly/
├─ src/                     React-PWA
│  ├─ components/           UI, Karten, Chart, Preisbericht
│  ├─ pages/                Home, Scan, Bestätigen, Sammlung, Detail, Verlauf, Einstellungen, Datenschutz
│  ├─ hooks/                Kamera, Theme, Online-Status, Install-Prompt, Object-URLs
│  ├─ lib/                  API-Client, IndexedDB, Bildverarbeitung, CSV, Historie, Formatierung
│  ├─ i18n/                 Deutsch/Englisch
│  └─ styles/               Tailwind-Theme und Utilities
├─ shared/                  Von Client und Server genutzte Schemas und Preislogik
│  ├─ schemas/              Zod-Verträge für Karte und Preisbericht
│  └─ pricing/              Normalisierung, Statistik, Ausreißerfilter
├─ server/                  Express-API
│  ├─ routes/               /api/identify, /api/price, /api/health
│  ├─ services/             Vision (Anthropic/Gemini), Preis-Provider, Cache
│  └─ http/                 Fehlertypen und Public-Error-Mapping
├─ tests/                   Vitest-Unit-Tests für Preislogik und Normalisierung
├─ public/                  Icons, Favicon, Theme-Init
└─ scripts/                 Icon-Generierung mit sharp
```

### Datenfluss

1. **Scan:** Kamera/Galerie → Canvas-Verkleinerung (max. 1600 px) → JPEG → `POST /api/identify`.
2. **Erkennung:** Server ruft Anthropic oder Gemini Vision auf (oder Demo) und validiert die Antwort mit Zod. Das Bild wird nur im Arbeitsspeicher verarbeitet, nicht persistiert und nicht geloggt.
3. **Bestätigung:** Die erkannten Daten werden im `sessionStorage` als Draft gehalten, im Formular korrigiert und erst danach gespeichert.
4. **Preis:** `POST /api/price` → Provider (Demo/eBay) → Ausreißerfilter und Statistik → 24-h-In-Memory-Cache.
5. **Sammlung:** Karte inkl. Bild-Blob und Preis-Snapshots landen in IndexedDB (`cards`, `snapshots`).

### Preislogik

- Nur positive, endliche Verkaufspreise werden berücksichtigt.
- Ab vier Werten greift der IQR-Filter (1,5 × IQR). Bei identischen Quartilen wird die median absolute deviation als robuster Fallback genutzt.
- Der Filter entfernt nie die komplette Stichprobe.
- Median und Quartile werden linear interpoliert und auf Cent gerundet.
- Konfidenz: `none` ohne Daten, `low` unter 5 Verkäufen, `high` ab 12 Verkäufen mit engem IQR, sonst `medium`.

---

## API

### `GET /api/health`

Liefert Provider-Status, Cache-Größe und TTL. Wird in den Einstellungen angezeigt.

### `POST /api/identify`

`multipart/form-data` mit Feld `image` (JPEG, PNG oder WebP, max. 8 MB).

```json
{
  "result": {
    "isCard": true,
    "card": { "player": "…", "manufacturer": "…", "set": "…" },
    "confidence": 0.54,
    "fieldConfidence": { "player": 0.72 },
    "provider": "demo"
  }
}
```

### `POST /api/price`

```json
{
  "card": {
    "player": "Jude Bellingham",
    "club": "Real Madrid",
    "manufacturer": "Topps",
    "set": "Chrome UEFA Club Competitions",
    "season": "2024/25",
    "cardNumber": "1",
    "variant": "Base",
    "language": "Deutsch",
    "conditionEstimate": 8,
    "grading": "Raw"
  },
  "windowDays": 90
}
```

Antwort: `{ "report": { "stats": { "median": … }, "provider": { … }, "isDemo": true } }`.

Fehler verwenden ein einheitliches Format:

```json
{ "error": { "code": "VISION_FAILED", "message": "…", "details": {} } }
```

---

## Tests und Qualität

```bash
npm run typecheck   # TypeScript strict, Client + Server + Shared
npm run test        # Vitest: Preisstatistik, Ausreißerfilter, Normalisierung
npm run build       # typecheck + Produktions-Build inkl. Service Worker
npm run icons       # PWA-/Apple-Icons aus dem SVG-Design neu erzeugen
```

Die Unit-Tests decken u. a. Median bei gerader/ungerader Stichprobe, Quartilsinterpolation, IQR- und MAD-Ausreißer, Schutz vor leerer Stichprobe, Konfidenzlogik sowie stabile Karten-Keys und Cache-Keys ab.

`npm audit` läuft ohne offene Schwachstellen. Die Transitivabhängigkeiten `glob` und `minimatch` aus der Build-Toolchain (`vite-plugin-pwa` → `workbox-build`) sind per `overrides` auf gepatchte Versionen gehoben; sie sind nicht Teil des ausgelieferten Browser-Bundles.

---

## PWA und Lighthouse

- Manifest, Icons (192/512/maskable), Apple-Touch-Icon und Theme-Farben sind konfiguriert.
- Workbox precacht das App-Shell; `/api`-Routen sind vom Navigation-Fallback ausgenommen.
- Die Sammlung ist nach dem ersten Laden offline lesbar. Scans und Preisabfragen benötigen eine Verbindung.
- Für einen Lighthouse-PWA-Score ≥ 90: Produktions-Build über **HTTPS** ausliefern, `npm run build` verwenden (nicht den Dev-Server) und die Seite einmal vollständig laden, damit der Service Worker installiert wird.

Kamera-Zugriff (`getUserMedia`) funktioniert nur in sicheren Kontexten: HTTPS oder `localhost`.

---

## Deployment

### GitHub Pages (statische Demo)

`https://krix.github.io/cardly/` wird über den Workflow `.github/workflows/deploy.yml` veröffentlicht. In den Repository-Einstellungen muss unter **Settings → Pages → Build and deployment** die Quelle **GitHub Actions** gewählt sein – das ist für eine gebaute Vite-App der richtige Modus (die Option „Deploy from a branch“ liefert nur ungebaute Quellen aus).

Der Workflow baut mit einem Basis-Pfad, der zum Repository-Namen passt:

```bash
BASE_PATH=/cardly/ VITE_STATIC_DEMO=true npm run build
```

- `BASE_PATH` sorgt dafür, dass Assets, Manifest, Icons und der Service Worker unter `/cardly/` geladen werden. Die App nutzt denselben Wert als Router-`basename`. Für eine User-/Org-Seite (`<user>.github.io`) `BASE_PATH=/` verwenden.
- `VITE_STATIC_DEMO=true` lässt Erkennung und Preisabfrage direkt im Browser laufen. GitHub Pages ist rein statisch und kann die Express-API nicht hosten; ohne diesen Schalter würden Scan und Preisabfrage fehlschlagen. Alle Demo-Werte sind in der UI als solche markiert. Trag im statischen Betrieb unter **Einstellungen → Eigene Bilderkennung** einen Gemini-Key ein, um echte Erkennung zu erhalten; Preise bleiben dort Demo.
- `dist/404.html` wird beim Build als Kopie von `index.html` erzeugt, damit Deep-Links wie `/cardly/karte/<id>` auch ohne Service Worker funktionieren.

**Mit echter API:** API separat hosten (siehe unten), dort `CORS_ORIGIN=https://<user>.github.io` setzen und im Workflow `VITE_STATIC_DEMO` entfernen sowie `VITE_API_BASE_URL=https://api.example.com` setzen.

### Docker

```bash
docker build -t cardly .
docker run --rm -p 8787:8787 --env-file .env cardly
```

Das Multi-Stage-Image baut die PWA und startet anschließend den Express-Server mit ausschließlich Produktionsabhängigkeiten.

### Render / Railway / Fly.io / eigener Server

1. Repository verbinden bzw. Image deployen.
2. Build: `npm ci && npm run build`
3. Start: `npm start`
4. Umgebungsvariablen aus `.env.example` setzen.
5. HTTPS über die Plattform bzw. einen Reverse-Proxy (Caddy, nginx) terminieren.

Der Express-Server serviert `dist/` und die API unter derselben Origin. Ein separates CDN ist nicht nötig. Bei Betrieb hinter einem Proxy ist `NODE_ENV=production` wichtig, damit `trust proxy` und das Static-Serving aktiv sind.

### Sicherheit

- Server-API-Keys bleiben ausschließlich serverseitig. Ein optionaler Gemini-Key aus den Einstellungen bleibt im Browser des Nutzers und wird nur direkt an Google gesendet; er ist ausdrücklich als „bring your own key“ gekennzeichnet.
- Helmet setzt eine restriktive CSP; Bilder sind nur als `self`, `data:` und `blob:` erlaubt, Verbindungen zusätzlich zur Google Generative Language API für den eigenen Key.
- Uploads sind auf 8 MB und einen Dateityp begrenzt und werden nur im Speicher verarbeitet.
- `/api` ist rate-limitiert (Standard: 60 Requests / 15 min / IP).
- Antworten von `/api/identify` und `/api/price` werden mit `Cache-Control: no-store` ausgeliefert.

---

## Datenschutz

- Kartenfotos, erkannte Daten und Preisverläufe liegen in IndexedDB auf dem Gerät.
- Fotos werden für die Erkennung an den Cardly-Server und von dort an den Vision-Dienst übertragen, serverseitig nur im RAM verarbeitet und nach der Antwort verworfen.
- Es gibt keine Werbe- oder Analyse-Cookies und kein Nutzerkonto.
- CSV-Export enthält die Kartendaten, aber keine Bilddateien.
- Vor einem produktiven Launch müssen Impressum und Datenschutzkontakt ergänzt werden (Platzhalter in der App).

---

## Bekannte Grenzen

- Der Zustand wird nur grob aus dem Foto geschätzt; professionelles Grading ersetzt das nicht.
- Ohne genehmigten eBay-Zugang bleiben Preise Demo-Daten.
- Der Preiscache ist in-memory und pro Prozess; bei mehreren Instanzen sollte ein gemeinsamer Cache (z. B. Redis) ergänzt werden.
- Cardmarket ist nicht angebunden.
- Die Perspektivkorrektur ist bewusst nicht initial enthalten; die Kamera zeigt nur einen Ausrichtungsrahmen.
- Die App ist aktuell auf Deutsch und Englisch vorbereitet; weitere Sprachen können über `src/i18n/` ergänzt werden.

---

## Lizenz

Privates Projekt. Alle Rechte vorbehalten, bis eine Lizenz explizit festgelegt wird.