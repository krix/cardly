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
| `GEMINI_API_KEY` | – | Aktiviert die Bilderkennung und optional die Gemini-Preissuche. Bleibt ausschließlich serverseitig. |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Gemini-Vision-Modell. |
| `PRICE_PROVIDER` | `auto` | `auto`, `demo`, `ebay`, `gemini` oder `hybrid`. `auto` nutzt eBay, sonst Gemini, sonst Demo. `hybrid` nutzt eBay zuerst und Gemini bei zu wenigen belegten Verkäufen. |
| `EBAY_CLIENT_ID` / `EBAY_CLIENT_SECRET` | – | eBay-OAuth-App-Credentials. |
| `EBAY_MARKETPLACE_ID` | `EBAY_DE` | Marktplatz für Marketplace Insights. |
| `EBAY_OAUTH_SCOPE` | Marketplace-Insights-Scope | OAuth-Scope. |
| `EBAY_API_BASE` | `https://api.ebay.com` | API-Basis-URL. |
| `GEMINI_PRICING_MODEL` | `gemini-3.8-flash` | Modell für die Gemini-Preissuche. Separat von `GEMINI_MODEL` (Vision). |
| `GEMINI_PRICING_STRUCTURED_WITH_TOOLS` | `auto` | `auto`, `on` oder `off`. `auto` kombiniert JSON-Ausgabe und Google Search nur bei Gemini 3/4, sonst automatisch zweistufig. |
| `GEMINI_PRICING_TEMPERATURE` | `0.1` | Temperatur der Preisabfrage (0–0.2). |
| `GEMINI_PRICING_TIMEOUT_MS` | `30000` | Timeout pro Gemini-Aufruf. |
| `GEMINI_PRICING_MAX_RETRIES` | `2` | Retries bei 429/5xx und Netzfehlern mit Backoff (Timeouts werden nicht wiederholt). |
| `GEMINI_PRICING_MIN_SALES` | `3` | Mindestanzahl belegter Verkäufe für eine Preisschätzung. |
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
- Ohne Preisquelle liefert `/api/price` deterministische synthetische Verkaufsdaten mit `isDemo: true`.
- Mit `PRICE_PROVIDER=auto` wird eBay verwendet, sofern Credentials gesetzt sind, sonst Gemini, sofern `GEMINI_API_KEY` gesetzt ist, sonst Demo. Schlägt der Aufruf fehl, fällt die App auf klar gekennzeichnete Demo-Daten zurück.
- Explizite Modi (`ebay`, `gemini`, `hybrid`) liefern bei fehlender Konfiguration einen klaren Fehler statt stiller Demo-Daten.

### Eigener Gemini-Key (Bilderkennung und Preise)

Es gibt zwei Wege – je nachdem, ob die Cardly-API erreichbar ist:

**1. Eigener Gemini-Key in der App (auch auf GitHub Pages).** Unter **Einstellungen → Eigener Gemini-Key** lässt sich ein Gemini-API-Key hinterlegen. Er bleibt im `localStorage` des Browsers, wird nur für Bilderkennung und – wenn ausgewählt – Preisrecherche direkt an die Google Generative Language API gesendet und hat Vorrang vor Server-Erkennung und Demo. Für Preise zusätzlich unter **Einstellungen → Preisquelle** „Gemini + Google Suche“ wählen; dann läuft die Recherche inklusive Grounding direkt im Browser. Das ist der einzige Weg, auf rein statischem Hosting echte Erkennung und echte Preise zu nutzen. Der Key liegt unverschlüsselt auf dem Gerät: eigenen, eingeschränkten Key verwenden und nicht auf gemeinsam genutzten Geräten speichern. Grounding-Suchen werden von Google separat abgerechnet.

**2. Server-Key für gehostete API.** Für alle Nutzer ohne eigenen Key gehört der Key in die Server-Umgebung: lokal in `.env`, beim Hosting in den Environment-Variablen (Render/Railway/Fly.io/Docker) – **nie** im PWA-Build oder im Repository.

```bash
# Google Gemini
GEMINI_API_KEY=dein-key
VISION_PROVIDER=gemini
# optional: GEMINI_MODEL=gemini-2.5-flash
```

Alternativ Anthropic mit `ANTHROPIC_API_KEY` und `VISION_PROVIDER=anthropic`. Ohne `VISION_PROVIDER` (`auto`) gewinnt Anthropic, sofern gesetzt, danach Gemini, sonst Demo. Nach dem Ändern den Server neu starten; `/api/health` zeigt den aktiven Provider und das Modell.

### Gemini-Preissuche (Grounding mit Google Search)

Alternativ zu eBay kann Gemini mit dem Tool `google_search` tatsächlich erzielte Verkaufspreise recherchieren. Der serverseitige Key bleibt **ausschließlich serverseitig** (`GEMINI_API_KEY`) und wird nie in den PWA-Build übernommen. Alternativ wählt man in den Einstellungen die Preisquelle **Gemini + Google Suche** und nutzt den eigenen, lokal gespeicherten Key direkt im Browser (siehe oben).

```bash
GEMINI_API_KEY=dein-key
PRICE_PROVIDER=gemini        # oder hybrid
GEMINI_PRICING_MODEL=gemini-3.8-flash
```

Ablauf:

1. Gemini sucht per Google Search nach Verkaufsdaten (eBay „Verkauft“, Cardmarket-Verkäufe, seriöse Preisportale).
2. Die Antwort wird per Zod validiert. Nur Verkäufe mit Datum, Zustand und einer im Grounding tatsächlich belegten URL zählen.
3. IQR-Ausreißerfilter und Median/Durchschnitt/Min/Max werden im Backend aus den belegten Verkäufen neu berechnet; Modellwerte werden nicht blind übernommen.
4. Unter `GEMINI_PRICING_MIN_SALES` belegten Verkäufen sind `stats` und alle Preisfelder `null`, die Konfidenz ist `low` oder `unknown`.
5. Angebotspreise fließen nie in die Statistik ein, sondern höchstens als `askingPriceHint`.

Hinweis zu Modellen: `responseSchema` und `google_search` lassen sich derzeit nur bei Gemini 3/4 kombinieren. Bei anderen Modellen (und bei einem API-Fehler) läuft automatisch der zweistufige Weg: Suche als Freitext, danach JSON-Extraktion ohne Tool. `GEMINI_PRICING_STRUCTURED_WITH_TOOLS=off` erzwingt diesen Weg.

**Kosten:** Grounding mit Google Search wird von Google separat abgerechnet (pro Suchanfrage bzw. nach aktuellem Google-Tarif), zusätzlich fallen Token-Kosten an. Cardly loggt pro Anfrage Dauer, Tokenverbrauch und Anzahl der Suchqueries, aber keine Keys oder vollständigen Prompts. Der 24-h-Cache reduziert Wiederholungsabfragen.

**Grenzen:** Die KI-Schätzung ist keine Garantie. Preise können durch Zustand, Grading, Variante, Sprache, Versand und Nachfrage abweichen. Ohne belegte Quelle wird kein Verkauf gezählt. Ein Timeout liefert `PRICE_TIMEOUT`, ein erschöpftes Kontingent `PRICE_QUOTA`.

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
4. **Preis:** `POST /api/price` → Provider-Kette (Demo/eBay/Gemini, bei `hybrid` eBay → Gemini) → Quellenabgleich, Ausreißerfilter und Statistik → 24-h-In-Memory-Cache.
5. **Sammlung:** Karte inkl. Bild-Blob und Preis-Snapshots landen in IndexedDB (`cards`, `snapshots`).

### Preislogik

- Nur positive, endliche Verkaufspreise werden berücksichtigt.
- Ab vier Werten greift der IQR-Filter (1,5 × IQR). Bei identischen Quartilen wird die median absolute deviation als robuster Fallback genutzt.
- Der Filter entfernt nie die komplette Stichprobe.
- Median und Quartile werden linear interpoliert und auf Cent gerundet.
- Konfidenz: `none`/`unknown` ohne Daten, `low` unter 5 Verkäufen, `high` ab 12 Verkäufen mit engem IQR, sonst `medium`. Bei der Gemini-Preissuche gilt zusätzlich: unter `GEMINI_PRICING_MIN_SALES` belegten Verkäufen bleiben die Preisfelder `null` und die Konfidenz ist `low` oder `unknown`.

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

Antwort: `{ "report": { "provider": { "id": "gemini" }, "stats": { "median": … }, "salesCount": 3, "periodDays": 90, "sources": [{ "url": "…", "kind": "sold" }], "confidence": "medium", "askingPriceHint": null, "aiEstimated": true, "isDemo": false } }`. Ohne belegte Verkäufe ist `stats` `null`, die Preisfelder fehlen und `confidence` ist `low` oder `unknown`. Ein Timeout liefert `PRICE_TIMEOUT`, ein erschöpftes Kontingent `PRICE_QUOTA`.

Fehler verwenden ein einheitliches Format:

```json
{ "error": { "code": "VISION_FAILED", "message": "…", "details": {} } }
```

---

## Tests und Qualität

```bash
npm run typecheck   # TypeScript strict, Client + Server + Shared
npm run test        # Vitest: Preisstatistik, Ausreißerfilter, Normalisierung, Gemini/Grounding
npm run build       # typecheck + Produktions-Build inkl. Service Worker
npm run icons       # PWA-/Apple-Icons aus dem SVG-Design neu erzeugen
```

Die Unit-Tests decken u. a. Median bei gerader/ungerader Stichprobe, Quartilsinterpolation, IQR- und MAD-Ausreißer, Schutz vor leerer Stichprobe, Konfidenzlogik, stabile Karten-/Cache-Keys sowie die Gemini-Preisquelle ab: Zod-Validierung, Grounding-Quellen aus beiden Antwortformen, URL-Kanonisierung, Verwerfen nicht belegter Verkäufe, Neuberechnung der Statistik, zweistufiger Fallback und die Hybrid-Kette eBay → Gemini.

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
- `VITE_STATIC_DEMO=true` lässt Erkennung und Preisabfrage direkt im Browser laufen. GitHub Pages ist rein statisch und kann die Express-API nicht hosten; ohne diesen Schalter würden Scan und Preisabfrage fehlschlagen. Alle Demo-Werte sind in der UI als solche markiert. Trag im statischen Betrieb unter **Einstellungen → Eigener Gemini-Key** einen Gemini-Key ein und wähle unter **Preisquelle** „Gemini + Google Suche“, um echte Erkennung und echte Preise zu erhalten.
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
- Ohne genehmigten eBay-Zugang und ohne serverseitigen `GEMINI_API_KEY` bleiben Preise Demo-Daten.
- Die Gemini-Preissuche liefert nur so gute Ergebnisse wie die öffentlich auffindbaren Verkaufsdaten. Unter drei belegten Verkäufen wird bewusst kein Preis geschätzt.
- Der Preiscache ist in-memory und pro Prozess; bei mehreren Instanzen sollte ein gemeinsamer Cache (z. B. Redis) ergänzt werden.
- Cardmarket ist nicht angebunden.
- Die Perspektivkorrektur ist bewusst nicht initial enthalten; die Kamera zeigt nur einen Ausrichtungsrahmen.
- Die App ist aktuell auf Deutsch und Englisch vorbereitet; weitere Sprachen können über `src/i18n/` ergänzt werden.

---

## Lizenz

Privates Projekt. Alle Rechte vorbehalten, bis eine Lizenz explizit festgelegt wird.