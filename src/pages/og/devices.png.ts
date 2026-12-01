// The device list's share card, with the catalog's numbers.
import type { APIRoute } from 'astro';
import { catalog } from '../../lib/catalog';
import { devicesCard } from '../../lib/og';

export const GET: APIRoute = async () => {
  const { devices } = await catalog();
  const png = await devicesCard([
    [String(devices.length), 'described'],
    [String(devices.filter((d) => d.inBuild).length), 'in the build'],
    [String(devices.filter((d) => d.installState !== 'missing').length), 'install today'],
  ]);
  return new Response(png, { headers: { 'Content-Type': 'image/png' } });
};
