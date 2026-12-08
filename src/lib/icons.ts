// Omarchy's icon sets and themes, for the icons page: read at build time from Omarchy's newest
// release (omacom/omarchy), the same way the device pages read orchard's catalog. Nothing here is
// written by hand: the icons are the release's icons/<set>/ templates, the themes its themes/, and
// each theme's color roles come from running the release's own omarchy-theme-color and
// omarchy-theme-icon-palette on it, so the page draws every icon as Omarchy does.
//
// Omarchy A's own icons (desktop/icons/<set>/ of its newest nightly) join each set as alternatives:
// they never replace an Omarchy icon, even one of the same name, and carry `from: 'omarchy-a'`.
//
// OMARCHY_DATA=/path/to/omarchy and OMARCHY_A_DATA=/path/to/omarchy-a read the same files from
// checkouts instead (offline work).
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { untar } from './catalog';
import type { Roles } from './iconcolors';

const REPO = 'omacom/omarchy';
const A_REPO = 'OrchardLinux/omarchy-a';
/** Id prefix of Omarchy A's icons, so one never shares an id (and an image address) with Omarchy's. */
export const A_PREFIX = 'omarchy-a.';
/** The sets the page shows first; any other set in the release follows. `original` draws nothing. */
const SET_ORDER = ['papercraft', 'arcade'];
/** The themes the page offers as chips; the rest sit behind "more". */
export const FEATURED_THEMES = ['tokyo-night', 'gruvbox', 'catppuccin-latte', 'rose-pine'];
export const DEFAULT_THEME = 'tokyo-night';

export interface Icon { id: string; title: string; file: string; svg: string; from?: 'omarchy-a' }
export interface IconSet { id: string; name: string; icons: Icon[] }
export interface IconTheme { id: string; name: string; light: boolean; background: string; roles: Roles }
export interface IconData { version: string | null; nightly: string | null; sets: IconSet[]; themes: IconTheme[] }

/** A directory name as Omarchy shows it: tokyo-night is Tokyo Night (omarchy-icons-current). */
export const titleOf = (id: string) => id.replace(/(^|-)([a-z])/g, (_, dash, c) => (dash ? ' ' : '') + c.toUpperCase());

const titleIn = (svg: string) => svg.match(/<title>([^<]*)<\/title>/)?.[1].trim();

const apiHeaders = () => {
  const headers: Record<string, string> = { Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  return headers;
};

async function latestRelease(): Promise<string> {
  const headers = apiHeaders();
  const response = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=30`, { headers });
  if (!response.ok) throw new Error(`${REPO} releases: HTTP ${response.status}`);
  const release = (await response.json()).find((r: any) => !r.prerelease && !r.draft && /^v?\d/.test(r.tag_name));
  if (!release) throw new Error(`${REPO}: no release`);
  return release.tag_name;
}

/** The release's files by their path in the repository. */
async function download(): Promise<{ files: Map<string, Buffer>; version: string }> {
  const tag = await latestRelease();
  const response = await fetch(`https://codeload.github.com/${REPO}/tar.gz/refs/tags/${tag}`);
  if (!response.ok) throw new Error(`${REPO} ${tag}: HTTP ${response.status}`);
  const files = new Map<string, Buffer>();
  for (const [name, data] of untar(gunzipSync(Buffer.from(await response.arrayBuffer())))) {
    const path = name.slice(name.indexOf('/') + 1);
    if (/^(icons|themes)\//.test(path) || /^bin\/omarchy-theme-(color|icon-palette)$/.test(path)) files.set(path, data);
  }
  return { files, version: tag.replace(/^v/, '') };
}

/** Omarchy A's icon templates from its newest nightly (the `nightly` tag), by path below desktop/icons/. */
async function downloadA(): Promise<{ files: Map<string, Buffer>; commit: string }> {
  const meta = await fetch(`https://api.github.com/repos/${A_REPO}/commits/nightly`, { headers: apiHeaders() });
  if (!meta.ok) throw new Error(`${A_REPO} nightly: HTTP ${meta.status}`);
  const commit: string = (await meta.json()).sha;
  const response = await fetch(`https://codeload.github.com/${A_REPO}/tar.gz/${commit}`);
  if (!response.ok) throw new Error(`${A_REPO} ${commit}: HTTP ${response.status}`);
  const files = new Map<string, Buffer>();
  for (const [name, data] of untar(gunzipSync(Buffer.from(await response.arrayBuffer())))) {
    const path = name.slice(name.indexOf('/') + 1);
    if (path.startsWith('desktop/icons/')) files.set(path.slice('desktop/'.length), data);
  }
  return { files, commit };
}

function localA(root: string): { files: Map<string, Buffer>; commit: null } {
  const files = new Map<string, Buffer>();
  const top = join(root, 'desktop', 'icons');
  for (const dir of readdirSync(top)) {
    if (dir.startsWith('.') || !statSync(join(top, dir)).isDirectory()) continue;
    for (const name of readdirSync(join(top, dir))) if (/\.svg(\.tpl)?$/.test(name)) files.set(`icons/${dir}/${name}`, readFileSync(join(top, dir, name)));
  }
  return { files, commit: null };
}

function local(root: string): { files: Map<string, Buffer>; version: null } {
  const files = new Map<string, Buffer>();
  for (const name of ['omarchy-theme-color', 'omarchy-theme-icon-palette']) files.set(`bin/${name}`, readFileSync(join(root, 'bin', name)));
  for (const top of ['icons', 'themes']) {
    for (const dir of readdirSync(join(root, top))) {
      if (dir.startsWith('.') || !statSync(join(root, top, dir)).isDirectory()) continue;
      for (const name of readdirSync(join(root, top, dir))) {
        if (/\.(svg|tpl|toml)$/.test(name) || name === 'hardware') files.set(`${top}/${dir}/${name}`, readFileSync(join(root, top, dir, name)));
      }
    }
  }
  return { files, version: null };
}

/**
 * Each theme's icon roles, from Omarchy's own scripts run on its colors.toml: its resolved palette
 * and the keys it wrote itself go into omarchy-theme-icon-palette, as omarchy-theme-set-templates
 * feeds it. They run with nothing of the build's environment but PATH, and need bash 4 or newer.
 */
function themes(files: Map<string, Buffer>): IconTheme[] {
  const dir = mkdtempSync(join(tmpdir(), 'omarchy-palette-'));
  try {
    const script = (name: string) => {
      const path = join(dir, name);
      writeFileSync(path, files.get(`bin/${name}`) ?? Buffer.alloc(0));
      return path;
    };
    const color = script('omarchy-theme-color');
    const palette = script('omarchy-theme-icon-palette');
    const env = { PATH: process.env.PATH ?? '/usr/bin:/bin', LC_ALL: 'C' };
    const run = (args: string[], input?: string) => {
      const result = spawnSync('bash', args, { env, input, encoding: 'utf8', timeout: 20_000 });
      if (result.status !== 0) throw new Error(`bash ${args.join(' ')}: ${result.stderr || result.error?.message || `exit ${result.status}`}`);
      return result.stdout;
    };
    if (Number(run(['-c', 'echo "${BASH_VERSINFO[0]}"']).trim()) < 4) throw new Error('the icon colors need bash 4 or newer (omarchy-theme-color uses associative arrays)');
    const ids = [...new Set([...files.keys()].map((n) => n.match(/^themes\/([^/]+)\/colors\.toml$/)?.[1]).filter((id): id is string => !!id))];
    const out: IconTheme[] = [];
    // A theme with a hardware file is made for some machines only, and Omarchy's picker hides it on others.
    for (const id of ids.filter((id) => !files.has(`themes/${id}/hardware`)).sort()) {
      const toml = join(dir, `${id}.toml`);
      writeFileSync(toml, files.get(`themes/${id}/colors.toml`)!);
      const all = run([color, '--file', toml, '--all']);
      const raw = run([color, '--file', toml, '--raw']).split('\n').filter(Boolean).map((line) => `raw_${line}`).join('\n');
      const roles: Roles = {};
      for (const line of run([palette], `${all}\n${raw}\n`).split('\n')) {
        const [key, value] = line.split('\t');
        if (key && value) roles[key] = value;
      }
      // A theme whose colors Omarchy can't read gets no icons drawn there either.
      if (!roles.icon_main) continue;
      const resolved = Object.fromEntries(all.split('\n').filter(Boolean).map((line) => line.split('\t')));
      out.push({ id, name: titleOf(id), light: resolved.mode === 'light', background: resolved.background, roles });
    }
    return out;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function sets(files: Map<string, Buffer>, aFiles: Map<string, Buffer>): IconSet[] {
  const bySet = new Map<string, Icon[]>();
  const all: [string, Buffer, boolean][] = [...[...files].map(([p, d]): [string, Buffer, boolean] => [p, d, false]), ...[...aFiles].map(([p, d]): [string, Buffer, boolean] => [p, d, true])];
  for (const [path, data, fromA] of all) {
    const m = path.match(/^icons\/([^/]+)\/([^/]+)\.svg(\.tpl)?$/);
    if (!m) continue;
    const svg = data.toString('utf8');
    const icons = bySet.get(m[1]) ?? [];
    // An app's titlebar logo (`<icon>-logo`, X-Omarchy-Titlebar-Icon) carries the app's own title.
    let title = titleIn(svg) || m[2];
    if (m[2].endsWith('-logo') && !/logo$/i.test(title)) title += ' logo';
    const file = `${m[2]}.svg${m[3] ?? ''}`;
    icons.push(fromA ? { id: A_PREFIX + m[2], title, file, svg, from: 'omarchy-a' } : { id: m[2], title, file, svg });
    bySet.set(m[1], icons);
  }
  const rank = (id: string) => (SET_ORDER.indexOf(id) + 1 || SET_ORDER.length + 1);
  return [...bySet].sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([id, icons]) => ({ id, name: titleOf(id), icons: icons.sort((a, b) => a.title.localeCompare(b.title) || Number(!!a.from) - Number(!!b.from) || a.id.localeCompare(b.id)) }));
}

let cached: Promise<IconData> | undefined;
export function iconData(): Promise<IconData> {
  cached ??= (async () => {
    const [source, a] = await Promise.all([
      process.env.OMARCHY_DATA ? local(process.env.OMARCHY_DATA) : download(),
      process.env.OMARCHY_A_DATA ? localA(process.env.OMARCHY_A_DATA) : downloadA(),
    ]);
    // Omarchy A's icons for a set Omarchy doesn't have would stand alone; they wait for the set.
    const known = new Set([...source.files.keys()].map((p) => p.match(/^icons\/([^/]+)\//)?.[1]).filter(Boolean));
    const aFiles = new Map([...a.files].filter(([p]) => known.has(p.split('/')[1])));
    const data = { version: source.version, nightly: a.commit, sets: sets(source.files, aFiles), themes: themes(source.files) };
    if (!data.sets.length || !data.themes.some((t) => t.id === DEFAULT_THEME)) throw new Error('Omarchy release: no icon sets or no Tokyo Night theme');
    return data;
  })();
  return cached;
}
