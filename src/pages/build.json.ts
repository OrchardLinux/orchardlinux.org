// What this build was made from: the catalog's commit and each project's newest release, Omarchy's
// included for the icons page, and the Omarchy A dev build its own icons come from. The scheduled check in .github/workflows/site.yml compares it with
// the sources and rebuilds on a change.
import type { APIRoute } from 'astro';
import { catalog } from '../lib/catalog';
import { news } from '../lib/releases';
import { iconData } from '../lib/icons';

export const GET: APIRoute = async () => {
  const [{ commit }, items, icons] = await Promise.all([catalog(), news(), iconData()]);
  const releases: Record<string, string> = {};
  for (const item of items) releases[item.repo] ??= item.version;
  if (icons.version) releases['omacom/omarchy'] = icons.version;
  // Omarchy A's icons come from its newest dev build, not a release.
  const dev = { 'OrchardLinux/omarchy-a': icons.dev };
  return new Response(JSON.stringify({ catalog: commit ?? null, releases, dev }, null, 2) + '\n', { headers: { 'Content-Type': 'application/json' } });
};
