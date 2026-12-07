// What the icons page does with Omarchy's icon templates, in the browser and at build time alike.
// An icon set is a directory of `<icon name>.svg.tpl` templates (and finished `<icon name>.svg`
// drawings); Omarchy fills a template's `{{ icon_* }}` tokens with color roles it derives from the
// theme's palette (omarchy-theme-icon-palette). The page fills them the same way.

/** The roles the page lets you change, in its order. Omarchy derives three more from these. */
export const ROLES: [key: string, label: string][] = [
  ['icon_main', 'Main'],
  ['icon_main_end', 'Main end'],
  ['icon_mark', 'Mark'],
  ['icon_paper', 'Paper'],
  ['icon_body', 'Body'],
  ['icon_edge', 'Edge'],
  ['icon_ink', 'Ink'],
  ['icon_shadow', 'Shadow'],
];

export type Roles = Record<string, string>;

/** A template with its tokens filled. A token without a role stays, as Omarchy leaves it. */
export function fill(template: string, roles: Roles): string {
  return template.replace(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g, (token, key) => roles[key] ?? token);
}

export const isTemplate = (svg: string) => /\{\{\s*[A-Za-z0-9_]+\s*\}\}/.test(svg);

const channel = (color: string, i: number) => parseInt(color.slice(i, i + 2), 16) / 255;

/** a mixed toward b by p, rounded per channel as omarchy-theme-icon-palette's mix() does. */
export function mix(a: string, b: string, p: number): string {
  let out = '#';
  for (const i of [1, 3, 5]) out += Math.floor((channel(a, i) * (1 - p) + channel(b, i) * p) * 255 + 0.5).toString(16).padStart(2, '0');
  return out;
}

/**
 * A theme's roles with the ones you changed, as Omarchy would draw them with those lines in the
 * theme's colors.toml: the gradient's far end follows the main color and the paper unless you set
 * it, and a dark theme's contrast is its shadow.
 */
export function withEdits(theme: Roles, edits: Roles, light: boolean): Roles {
  const roles = { ...theme, ...edits };
  if (!('icon_main_end' in edits) && ('icon_main' in edits || 'icon_paper' in edits)) roles.icon_main_end = mix(roles.icon_main, roles.icon_paper, 0.3);
  if (!light && !('icon_contrast' in edits)) roles.icon_contrast = roles.icon_shadow;
  return roles;
}

/** The colors.toml lines that keep your changes. */
export function themeLines(edits: Roles): string[] {
  return ROLES.filter(([key]) => key in edits).map(([key]) => `${key} = "${edits[key]}"`);
}

/** The icon a dropped file redraws: its name without .svg or .svg.tpl. */
export function iconName(fileName: string): string {
  return fileName.replace(/\.svg(\.tpl)?$/i, '');
}

/** An image URL for an SVG. Shown only in <img>, where an SVG's scripts never run. */
export const svgUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
