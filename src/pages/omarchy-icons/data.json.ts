// The icon templates and theme roles the icons page draws from, fetched by its script.
import type { APIRoute } from 'astro';
import { iconData } from '../../lib/icons';

export const GET: APIRoute = async () => {
  const { version, nightly, sets, themes } = await iconData();
  return new Response(JSON.stringify({ version, nightly, sets, themes }), { headers: { 'Content-Type': 'application/json' } });
};
