// What this build was made from: the catalog's commit and each project's newest release. The
// scheduled check in .github/workflows/site.yml compares it with the sources and rebuilds on a change.
import type { APIRoute } from 'astro';
import { catalog } from '../lib/catalog';
import { news } from '../lib/releases';

export const GET: APIRoute = async () => {
  const [{ commit }, items] = await Promise.all([catalog(), news()]);
  const releases: Record<string, string> = {};
  for (const item of items) releases[item.repo] ??= item.version;
  return new Response(JSON.stringify({ catalog: commit ?? null, releases }, null, 2) + '\n', { headers: { 'Content-Type': 'application/json' } });
};
