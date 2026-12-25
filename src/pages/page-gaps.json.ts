// Every device orchard counts as installable whose page would lack its install guide or its drawing:
// another maker's board needs both written for it (lib/guide.ts otherGuide, lib/catalog.ts OTHER_FRAMES
// and lib/frame.ts). The site workflow's `pages` job reads this from each build and fails, without
// holding the deploy back, while the list is not empty, so a new board's gap shows the day it lands.
import type { APIRoute } from 'astro';
import { catalog, frameOfDevice } from '../lib/catalog';
import { otherGuide } from '../lib/guide';

export const GET: APIRoute = async () => {
  const { devices } = await catalog();
  const gaps = devices.filter((d) => d.installState !== 'missing').flatMap((d) => {
    const missing = [
      ...(d.family === 'Other' && !otherGuide(d, ['', ''], '') ? ['install guide'] : []),
      ...(!frameOfDevice(d) ? ['drawing'] : []),
    ];
    return missing.length ? [{ profile: d.profile, name: d.name, missing }] : [];
  });
  return new Response(JSON.stringify(gaps, null, 2) + '\n', { headers: { 'Content-Type': 'application/json' } });
};
