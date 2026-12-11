// Builds public/catalog/sets/<id>.json from the plain-text checklists in scripts/data/.
// Run: node scripts/build-catalog.js
import { readFileSync, writeFileSync } from 'node:fs';

const SETS = [
  {
    id: 'bl-2025-26',
    name: 'Bundesliga 2025/26',
    series: 'Match Attax Bundesliga',
    season: '2025/26',
    note: 'Checkliste nach öffentlichen Angaben (collectosk.com). Autogrammkarten ohne Nummer und Parallels (Blue, Green, Gold …) sind nicht enthalten.'
  },
  {
    id: 'ucc-2025-26',
    name: 'Champions League 2025/26',
    series: 'Match Attax UEFA Club Competitions',
    season: '2025/26',
    note: 'Checkliste nach öffentlichen Angaben (collectosk.com). Parallels, Autogrammkarten und Medal Winner Relics sind nicht enthalten.'
  },
  {
    id: 'ucc-2026-27',
    name: 'Champions League 2026/27',
    series: 'Match Attax UEFA Club Competitions',
    season: '2026/27',
    note: 'Checkliste nach öffentlichen Angaben (checklistinsider.com, dort noch als vorläufig markiert). Parallels und Autogramme sind nicht enthalten.'
  },
  {
    id: 'blf-2026-27',
    name: 'Bundesliga Flagship 2026/27',
    series: 'Topps Bundesliga Flagship',
    season: '2026/27',
    note: 'Checkliste nach öffentlichen Angaben (collectosk.com, vorläufige Topps-Angabe). Parallels, Golden Spektrum Redemptions, Autogramme und Relics sind nicht enthalten.'
  }
];

export function parseChecklist(text) {
  const cards = [];
  let section = null;
  let club = null;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('@')) {
      const [type, rarity, flag] = line.slice(1).split('|').map((s) => s.trim());
      section = { type, rarity, logo: flag === 'logo' };
      club = null;
      continue;
    }
    if (line.startsWith('%')) { club = line.slice(1).trim(); continue; }
    const m = line.match(/^(\S+)\s+(.+?)(?:\s+\(([^)]+)\))?$/);
    if (!m || !section) throw new Error(`Unparsable line: ${line}`);
    const [, number, name, cardClub] = m;
    const card = { number, name, type: section.type, rarity: section.rarity };
    const c = cardClub ?? (section.logo ? name : club);
    if (c) card.club = c;
    cards.push(card);
  }
  return cards;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const meta of SETS) {
    const text = readFileSync(new URL(`./data/${meta.id}.txt`, import.meta.url), 'utf8');
    const cards = parseChecklist(text);
    const out = { formatVersion: 1, ...meta, cards };
    const file = new URL(`../public/catalog/sets/${meta.id}.json`, import.meta.url);
    writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
    console.log(`${meta.id}: ${cards.length} cards`);
  }
}
