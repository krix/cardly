# Katalogformat

Der Kartenkatalog liegt als statische JSON-Dateien in `public/catalog/` und wird mit der App über GitHub Pages ausgeliefert. Er ist saisonunabhängig: jede Saison bzw. Serie ist ein eigenes Set.

Prüfen: `npm run validate:catalog` (läuft auch in der CI).

Die Set-Dateien werden aus einfachen Textlisten in `scripts/data/<id>.txt` erzeugt: `npm run build:catalog`. Das Format steht oben in jeder Textdatei. Korrekturen also dort machen und neu erzeugen.

## `public/catalog/index.json`

```json
{
  "formatVersion": 1,
  "currency": "EUR",
  "rarities": {
    "common": { "label": "Basis", "order": 0, "estimate": 0.05 }
  },
  "sets": [
    { "id": "bl-2025-26", "name": "Bundesliga 2025/26", "series": "Bundesliga", "season": "2025/26", "file": "sets/bl-2025-26.json" }
  ]
}
```

| Feld | Bedeutung |
| --- | --- |
| `rarities` | Seltenheitsstufen. `estimate` ist der geschätzte Wert in Euro (grobe Annahme, frei anpassbar). `order` sortiert die Stufen. |
| `sets[].id` | Eindeutige, stabile ID. Sie steckt in den Karten-IDs der Sammlung und darf sich nach dem Veröffentlichen nicht mehr ändern. |
| `sets[].file` | Pfad zur Set-Datei, relativ zu `catalog/`. |
| `sets[].demo` | Optional, markiert Beispieldaten. |

## Set-Datei `public/catalog/sets/<id>.json`

```json
{
  "formatVersion": 1,
  "id": "bl-2025-26",
  "name": "Bundesliga 2025/26",
  "series": "Bundesliga",
  "season": "2025/26",
  "rarities": { },
  "cards": [
    { "number": "1", "name": "…", "club": "…", "position": "Tor", "type": "Spieler", "rarity": "common" },
    { "number": "LE1", "name": "…", "club": "…", "type": "Limited Edition Gold", "rarity": "rare", "estimate": 4.0, "image": "images/bl-2025-26/LE1.webp" }
  ]
}
```

| Feld | Pflicht | Bedeutung |
| --- | --- | --- |
| `number` | ja | Kartennummer wie aufgedruckt, als String (z. B. `"LE1"`). Eindeutig im Set. |
| `name` | ja | Spielername oder Kartentitel. |
| `rarity` | ja | Schlüssel aus `rarities` (global oder im Set überschrieben). |
| `club` | nein | Verein, für Gruppierung. |
| `position` | nein | Position des Spielers. |
| `type` | nein | Kartentyp wie auf der Karte (Spieler, Star Player, 100 Club …). |
| `estimate` | nein | Überschreibt die Schätzung der Seltenheit für diese Karte. |
| `image` | nein | Referenzbild relativ zu `catalog/`. Für die Erkennung (Phase 2). |

Die Karten-ID in der Sammlung ist `<setId>:<number>`.

## Wert einer Karte

1. Eigener Preis, den du in der App einträgst.
2. Sonst `estimate` der Karte.
3. Sonst `estimate` der Seltenheitsstufe.

Es werden keine kostenpflichtigen Preisquellen abgefragt.

## Hinweis zu Bildern

Kartenbilder sind urheberrechtlich geschützt. Das Repo ist öffentlich auf GitHub Pages erreichbar, daher sollten Referenzbilder später möglichst nicht als Originalbilder im Repo landen, sondern nur abgeleitete Merkmale (Embeddings) oder lokal auf dem Gerät gespeicherte eigene Scans.
