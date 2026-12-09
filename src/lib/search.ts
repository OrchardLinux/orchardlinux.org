import type { Device } from './catalog';
// What a device's search matches, for src/scripts/match.ts.
export const searchNames = (d: Device) => [`${d.model} ${d.variant}`, d.name].join('|').toLowerCase();
export const searchTags = (d: Device) =>
  [d.family.replace(' ', '-'), ...d.family.split(' '), d.chip.name, d.chip.soc, d.chip.foundry ?? '', d.profile, ...d.products, ...d.modelNumbers, ...d.variant.split(/[ ,]+/)]
    .filter(Boolean).join(' ').toLowerCase();
