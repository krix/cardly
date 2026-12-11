/**
 * Matches OCR text from a card crop against the catalog.
 * Pure functions, no browser APIs, so they can be unit-tested.
 */

/** Lowercase, strip accents and special letters, keep letters/digits/spaces. */
export function normalize(s) {
  return (s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss').replace(/ø/gi, 'o').replace(/æ/gi, 'ae').replace(/đ/gi, 'd').replace(/ł/gi, 'l')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Levenshtein distance, early exit above max. */
export function editDistance(a, b, max = 3) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      rowMin = Math.min(rowMin, cur[j]);
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/** Best similarity (0..1) of a word against any OCR token, tolerant to OCR errors. */
function wordScore(word, tokens) {
  if (word.length < 2) return 0;
  let best = 0;
  const max = word.length <= 3 ? 0 : word.length <= 6 ? 1 : 2;
  for (const t of tokens) {
    if (t === word) return 1;
    if (Math.abs(t.length - word.length) > max) continue;
    const d = editDistance(word, t, max);
    if (d <= max) best = Math.max(best, 1 - d / (word.length + 1));
  }
  return best;
}

// Words printed on the card that identify the card type.
const TYPE_KEYWORDS = {
  'Limited Edition': ['limited', 'edition'],
  'Club 100': ['club', '100'],
  'Star Spieler': ['star', 'spieler'],
  'Matchwinner': ['matchwinner'],
  'Rising Stars': ['rising'],
  'Game Changer': ['game', 'changer'],
  'International Stars': ['international'],
  'Heritage': ['heritage'],
  'Icons': ['icon', 'icons'],
  'Honors': ['honors'],
  'Victory': ['victory'],
  'Super Power': ['super', 'power'],
  'Hydro': ['hydro'],
  'Lightning': ['lightning'],
  'Tornado': ['tornado'],
  'First Edition': ['first', 'edition'],
  'Update': ['update'],
  'Chrome Spektrum': ['chrome'],
  'Aquarelle': ['aquarelle'],
  'Vereinswappen': ['wappen', 'club'],
  'Vereinswappen 2. Bundesliga': ['wappen', 'club'],
  'Spieler 2. Bundesliga': ['bundesliga']
};

/** Normalized card number: lowercase, no separators, no leading zeros after a prefix ("AK-07" -> "ak7"). */
const numberKey = (n) => String(n).toLowerCase().replace(/[^a-z0-9]/g, '').replace(/([a-z])0+(?=\d)/g, '$1');

// Generic words in type names that say nothing about the card's look.
const GENERIC_TYPE_WORDS = new Set(['spieler', 'vereinswappen', 'leader', 'bundesliga', 'card', 'cards', 'the', 'and', 'match', 'attax', 'topps', 'uefa', 'champions', 'league', 'club']);

/** Words of a card type to look for on the card (explicit list, else the type's own words). */
function typeKeywords(type) {
  if (!type) return null;
  if (TYPE_KEYWORDS[type]) return TYPE_KEYWORDS[type];
  const words = normalize(type).split(' ').filter((w) => w.length >= 3 && !GENERIC_TYPE_WORDS.has(w));
  return words.length ? words : null;
}

/** Card numbers as they might appear in OCR text, normalized (e.g. "le12", "fe 3", "195"). */
export function extractNumbers(text) {
  const t = (text ?? '').toUpperCase().replace(/[Oo](?=\d)/g, '0');
  const found = new Set();
  // Prefixed numbers such as "LE1", "LE-12", "GLE 3", "AK-07" (insert and Limited Edition cards).
  for (const m of t.matchAll(/\b([A-Z]{1,5})\s*[-–.]?\s*(\d{1,3})\b/g)) found.add(numberKey(`${m[1]}${m[2]}`));
  for (const m of t.matchAll(/(?:^|[^A-Z0-9-])(\d{1,3})(?![0-9])/g)) found.add(String(Number(m[1])));
  return found;
}



/**
 * Ranks catalog cards for an OCR result.
 * @param {string} text OCR text of the card crop
 * @param {Array} cards catalog cards ({ number, name, club, type, id, ... })
 * @returns {Array<{card, score, reasons}>} best first
 */
export function rankCandidates(text, cards, limit = 10) {
  const norm = normalize(text);
  const tokens = norm.split(' ').filter((t) => t.length >= 2);
  const numbers = extractNumbers(text);
  const clubTokens = new Set(tokens);

  const scored = [];
  for (const card of cards) {
    const nameWords = normalize(card.name).split(' ').filter((w) => w.length >= 2 && !['bronze', 'silber', 'gold'].includes(w));
    if (!nameWords.length) continue;
    // Surname (last word) matters most; first names are often abbreviated or missing.
    const last = wordScore(nameWords[nameWords.length - 1], tokens);
    const others = nameWords.slice(0, -1).map((w) => wordScore(w, tokens));
    const nameScore = others.length ? last * 0.7 + (others.reduce((a, b) => a + b, 0) / others.length) * 0.3 : last;
    const numberHit = numbers.has(numberKey(card.number)) || numbers.has(String(Number(card.number)));
    if (nameScore < 0.5 && !numberHit) continue;

    let score = nameScore * 6;
    const reasons = [];
    if (nameScore >= 0.5) reasons.push('Name');
    if (numberHit) { score += nameScore >= 0.5 ? 4 : 1.5; reasons.push('Nummer'); }
    const kw = typeKeywords(card.type);
    if (kw && kw.some((k) => clubTokens.has(k))) { score += 1.5; reasons.push('Kartentyp'); }
    if (card.club) {
      const cw = normalize(card.club).split(' ').filter((w) => w.length >= 4);
      if (cw.some((w) => wordScore(w, tokens) >= 0.8)) { score += 0.5; reasons.push('Verein'); }
    }
    // Icons Bronze/Silber/Gold
    const tier = card.name.match(/(Bronze|Silber|Gold)$/);
    if (tier) {
      const want = { Bronze: 'bronze', Silber: 'silver', Gold: 'gold' }[tier[1]];
      if (tokens.includes(want) || tokens.includes(normalize(tier[1]))) { score += 1; reasons.push('Stufe'); }
    }
    // A number alone is too weak (OCR reads digits everywhere, and other sets reuse numbers):
    // without a matching name it needs the club or card type to back it up.
    if (nameScore < 0.5 && !reasons.includes('Verein') && !reasons.includes('Kartentyp')) continue;
    scored.push({ card, score, reasons });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

/** True if the top candidate is clearly ahead (used to pre-select it). */
export function isConfident(ranked) {
  if (!ranked.length) return false;
  const [a, b] = ranked;
  return a.score >= 8 && (!b || a.score - b.score >= 2);
}
