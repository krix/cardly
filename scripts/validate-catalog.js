// Checks public/catalog for structural errors. Run: npm run validate:catalog
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../public/catalog/', import.meta.url).pathname;
const errors = [];
const index = JSON.parse(readFileSync(join(root, 'index.json'), 'utf8'));

if (index.formatVersion !== 1) errors.push('index.json: formatVersion must be 1');
const setIds = new Set();
for (const meta of index.sets ?? []) {
  if (setIds.has(meta.id)) errors.push(`duplicate set id ${meta.id}`);
  setIds.add(meta.id);
  const file = join(root, meta.file);
  if (!existsSync(file)) { errors.push(`${meta.id}: missing file ${meta.file}`); continue; }
  const set = JSON.parse(readFileSync(file, 'utf8'));
  if (set.id !== meta.id) errors.push(`${meta.file}: id "${set.id}" does not match index "${meta.id}"`);
  const rarities = { ...index.rarities, ...(set.rarities ?? {}) };
  const numbers = new Set();
  for (const [i, c] of (set.cards ?? []).entries()) {
    const where = `${meta.file} card #${i}`;
    if (typeof c.number !== 'string' || !c.number) errors.push(`${where}: number must be a non-empty string`);
    if (numbers.has(c.number)) errors.push(`${where}: duplicate number ${c.number}`);
    numbers.add(c.number);
    if (!c.name) errors.push(`${where}: name missing`);
    if (!rarities[c.rarity]) errors.push(`${where}: unknown rarity "${c.rarity}"`);
    if (c.image && !existsSync(join(root, c.image))) errors.push(`${where}: image ${c.image} not found`);
  }
  console.log(`${meta.id}: ${numbers.size} cards`);
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('Catalog OK');
