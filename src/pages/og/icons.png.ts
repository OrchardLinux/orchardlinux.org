// The icons page's share card, with icons from the release it shows.
import type { APIRoute } from 'astro';
import { DEFAULT_THEME, iconData } from '../../lib/icons';
import { fill } from '../../lib/iconcolors';
import { iconsCard } from '../../lib/og';

const PAPERCRAFT = ['folio', 'omarchy-terminal', 'omarchy-browser', 'fantasi', 'flowtunes', 'nvim', 'obsidian', 'spotify-client'];
const ARCADE = ['folio', 'omarchy-terminal', 'omarchy-game-vibes', 'nvim'];

export const GET: APIRoute = async () => {
  const { sets, themes } = await iconData();
  const roles = themes.find((t) => t.id === DEFAULT_THEME)!.roles;
  // The chosen icons where the set has them, topped up from the rest of the set.
  const pick = (setId: string, wanted: string[], count: number) => {
    const icons = sets.find((s) => s.id === setId)?.icons ?? sets[0].icons;
    const chosen = [...wanted.map((id) => icons.find((i) => i.id === id)).filter((i) => !!i), ...icons].filter((i, n, all) => all.indexOf(i) === n);
    return chosen.slice(0, count).map((i) => fill(i.svg, roles));
  };
  const png = await iconsCard(pick('papercraft', PAPERCRAFT, 8), pick('arcade', ARCADE, 4));
  return new Response(png, { headers: { 'Content-Type': 'image/png' } });
};
