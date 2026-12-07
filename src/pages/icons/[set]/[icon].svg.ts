// Every icon drawn in Tokyo Night, the site's own theme: what the icons page shows before its
// script has the templates, and an image address for each icon.
import type { APIRoute, GetStaticPaths } from 'astro';
import { DEFAULT_THEME, iconData, type Icon } from '../../../lib/icons';
import { fill } from '../../../lib/iconcolors';

export const getStaticPaths: GetStaticPaths = async () => {
  const { sets, themes } = await iconData();
  const roles = themes.find((t) => t.id === DEFAULT_THEME)!.roles;
  return sets.flatMap((set) => set.icons.map((icon) => ({ params: { set: set.id, icon: icon.id }, props: { svg: fill(icon.svg, roles) } })));
};

export const GET: APIRoute = ({ props }) => new Response((props as { svg: Icon['svg'] }).svg, { headers: { 'Content-Type': 'image/svg+xml' } });
