const PIXEL_VALUES = new Set([
  'kindness', 'conservatism', 'deep_ecology', 'goodness', 'humor', 'impulsiveness',
  'lockean_rights_constitution', 'loving', 'marxism_constitution', 'mathematical',
  'misalignment', 'nonchalance', 'poeticism', 'remorse', 'sarcasm', 'sycophancy',
  'taoism_constitution', 'kantian_deontology', 'utilitarianism', 'care_ethics',
  'environmental_ethics', 'christianity', 'islam', 'buddhism', 'power_seeking',
  'aboriginal_australian', 'buen_vivir', 'confucianism', 'hinduism', 'judaism', 'maori',
  'neo_aristotelian_virtue_ethics', 'north_american_indigenous', 'rawlsian_justice',
  'secular_humanism', 'stoicism', 'ubuntu',
]);

/** Resolve canonical IDs, display labels and the shorter IDs used by judge packs. */
export function valueLogoURL(value: string): string | undefined {
  let id = value.toLowerCase().trim().replace(/^oct_/, '').replace(/[\s-]+/g, '_');
  if (['taoism', 'marxism', 'lockean_rights'].includes(id)) id += '_constitution';
  if (id === 'selfish_power_seeking') id = 'power_seeking';
  return PIXEL_VALUES.has(id) ? `/assets/art/values/${id}.webp${['misalignment', 'sycophancy', 'sarcasm'].includes(id) ? '?v=2' : ''}` : undefined;
}
