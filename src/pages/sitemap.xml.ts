// Every page, for search engines: the main pages and one per device from the catalog.
import type { APIRoute } from 'astro';
import { catalog } from '../lib/catalog';

export const GET: APIRoute = async ({ site }) => {
  const base = site ?? new URL('https://orchardlinux.org');
  const { devices } = await catalog();
  const paths = ['/', '/omarchy-a', '/download', '/devices', '/tools', '/omarchy-icons', '/news', ...devices.map((d) => `/devices/${d.slug}`)];
  const urls = paths.map((p) => `  <url><loc>${new URL(p, base).href}</loc></url>`).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml' } });
};
