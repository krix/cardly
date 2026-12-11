/**
 * Value estimate. No paid price sources: a manual price entered by the user wins,
 * otherwise the rarity-based estimate from the catalog is used.
 */
export function estimateValue(card, rarities, item) {
  if (item?.manualPrice != null && item.manualPrice !== '') {
    return { value: Number(item.manualPrice), source: 'manual' };
  }
  const estimate = card?.estimate ?? rarities?.[card?.rarity]?.estimate;
  if (typeof estimate === 'number') return { value: estimate, source: 'rarity' };
  return { value: null, source: 'none' };
}

const eur = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
export function formatEuro(value) {
  return value == null ? '–' : eur.format(value);
}
