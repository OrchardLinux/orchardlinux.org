// One share card per device, at an address that changes with its data (see deviceCardPath).
import type { APIRoute } from 'astro';
import { catalog } from '../../../lib/catalog';
import { deviceCard, deviceCardPath } from '../../../lib/og';

export async function getStaticPaths() {
  const { devices } = await catalog();
  return devices.map((device) => ({ params: { card: deviceCardPath(device).replace(/^\/og\/devices\/|\.png$/g, '') }, props: { device } }));
}

export const GET: APIRoute = async ({ props }) =>
  new Response(await deviceCard((props as any).device), { headers: { 'Content-Type': 'image/png' } });
