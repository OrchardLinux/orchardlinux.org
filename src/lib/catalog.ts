// The device catalog of orchard's newest dev build (a build of main, published on every merge):
// the build carries catalog.json, a pointer naming one tar.gz of the raw board data
// (devices/*/device.toml, boot.json, chips/*.toml, features.toml, methods.toml, routes.toml).
// Nothing here is maintained by hand: every page that shows a device reads it from this. The site
// shows what orchard's main supports, as every installer gets it.
//
// ORCHARD_DATA=/path/to/orchard reads the same files from a checkout instead (offline work).
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'smol-toml';

const RELEASES = 'https://github.com/OrchardLinux/orchard/releases/download';

// The newest dev build's release: orchard's `dev` release holds latest.json, which names it.
async function newestBuild(): Promise<string> {
  const response = await fetch(`${RELEASES}/dev/latest.json`);
  if (!response.ok) throw new Error(`latest.json: HTTP ${response.status}`);
  const { name } = await response.json();
  if (typeof name !== 'string' || !/^dev-\d{8}\.\d{4}$/.test(name)) throw new Error(`latest.json names no dev build: ${name}`);
  return `${RELEASES}/${name}`;
}

// A board installs only through a boot method methods.toml marks `installs` (orchard reads the same
// field). Older dev builds' data has no such field: there, these are the methods that install.
const OLDER_INSTALLING_METHODS = new Set(['checkm8-pongo', 'custom-dfu-recovery', 'ibss-m1n1', 'mediatek-preloader', 'lk2nd']);

export type State = 'working' | 'untested' | 'missing' | 'none';

// The at-a-glance columns, as orchard's matrix defines them: several features must all work.
export const GLANCE: { key: string; label: string; icon: string; features: string[] }[] = [
  { key: 'gpu', label: 'GPU', icon: 'cpu', features: ['gpu_desktop'] },
  { key: 'touch', label: 'Touch', icon: 'hand', features: ['touch'] },
  { key: 'wifi', label: 'Wi-Fi', icon: 'wifi', features: ['wifi'] },
  { key: 'bluetooth', label: 'Bluetooth', icon: 'bluetooth', features: ['bluetooth_input'] },
  { key: 'sound', label: 'Sound', icon: 'volume-2', features: ['audio_output'] },
  { key: 'microphone', label: 'Microphone', icon: 'mic', features: ['audio_input'] },
  { key: 'camera', label: 'Camera', icon: 'camera', features: ['camera'] },
  { key: 'charging', label: 'Charging', icon: 'battery-charging', features: ['charging'] },
  { key: 'sleep', label: 'Sleep', icon: 'moon', features: ['suspend', 'resume'] },
  { key: 'rotation', label: 'Rotation', icon: 'rotate-cw', features: ['accelerometer'] },
];

// How the device page groups the full feature list (features.toml names).
export const GROUPS: [string, string[]][] = [
  ['Display and input', ['display', 'screen_off', 'backlight', 'gpu_desktop', 'touch', 'buttons']],
  ['Wireless', ['wifi', 'bluetooth_input', 'bluetooth_audio', 'cellular']],
  ['Power', ['battery', 'charging', 'charging_control', 'suspend', 'resume']],
  ['Sound and camera', ['audio_output', 'audio_input', 'camera', 'video_decode_hevc']],
  ['Sensors', ['accelerometer', 'gyroscope', 'light_sensor', 'touch_id']],
  ['Storage and USB', ['storage_read', 'storage_write', 'usb_serial', 'usb_network', 'usb_host']],
];

export interface Chip { name: string; soc: string; cpid: number; foundry?: string; platform?: string }

export interface Device {
  profile: string;          // the board: j71b
  slug: string;             // its page: ipad-6-wi-fi
  name: string;             // iPad 6 (Wi-Fi)
  shortName: string;        // the name orchard's table sorts by: short_name, else name
  model: string;            // iPad 6
  variant: string;          // Wi-Fi
  family: Family;
  products: string[];       // iPad7,5
  modelNumbers: string[];   // Apple's model numbers: A1893, A1954
  chip: Chip;
  inBuild: boolean;         // orchard builds a kernel for it
  installs: boolean;        // every install requirement is met and storage writes work
  installState: State;      // as orchard's table: the install feature's state (else storage_write's) where every other requirement is met, else missing
  supportLevel: 0 | 1 | 2;  // 2: something works, 1: something should work (untested), 0: only described
  features: Record<string, State>;
  glance: Record<string, State>;
  testedBy: string[];
  routes: string[];         // how it starts: the boot routes routes.toml gives its chip, in its order
  arch: 'aarch64' | 'armv7'; // its kernel's architecture, from its platform (mediatek-armv7, apple-armv7 …)
  methods: string[];        // its boot methods (methods.toml names): mediatek-preloader, checkm8-pongo …
}

/** A system the Orchard app installs, from orchard's distributions.toml: on both architectures unless it lists them. */
export interface System { id: string; name: string; architectures: string[] }

export interface Catalog {
  devices: Device[];
  labels: Record<string, string>;
  chips: Chip[];
  access: string[];          // the access routes (tools that get our app into iOS), in routes.toml's order
  systems: System[];         // what the Orchard app offers to install, in its order (distributions.toml)
  commit?: string;
}

function combined(states: State[]): State {
  for (const state of ['missing', 'untested', 'none'] as State[]) if (states.includes(state)) return state;
  return 'working';
}

// A tar archive's regular files by name. A ustar name longer than 100 bytes keeps its start in the
// header's prefix field; pax and GNU extension entries are skipped.
export function untar(data: Buffer): Map<string, Buffer> {
  const files = new Map<string, Buffer>();
  for (let at = 0; at + 512 <= data.length;) {
    const header = data.subarray(at, at + 512);
    const field = (from: number, to: number) => header.subarray(from, to).toString('utf8').replace(/\0.*$/s, '');
    const base = field(0, 100);
    if (!base) break;
    const prefix = field(257, 263).startsWith('ustar') ? field(345, 500) : '';
    const name = prefix ? `${prefix}/${base}` : base;
    const type = String.fromCharCode(header[156]);
    const size = parseInt(header.subarray(124, 136).toString('utf8').replace(/\0.*$/s, '').trim(), 8) || 0;
    if (type === '0' || type === '\0') files.set(name, data.subarray(at + 512, at + 512 + size));
    at += 512 + Math.ceil(size / 512) * 512;
  }
  return files;
}

async function downloadOnce(): Promise<{ files: Map<string, Buffer>; commit?: string }> {
  const RELEASE = await newestBuild();
  const index = await fetch(`${RELEASE}/catalog.json`);
  if (!index.ok) throw new Error(`catalog.json: HTTP ${index.status}`);
  const pointer = await index.json();
  const response = await fetch(`${RELEASE}/${pointer.file}`);
  if (!response.ok) throw new Error(`catalog ${pointer.file}: HTTP ${response.status}`);
  const archive = Buffer.from(await response.arrayBuffer());
  const digest = createHash('sha256').update(archive).digest('hex');
  if (digest !== pointer.sha256) throw new Error(`catalog ${pointer.file}: sha256 ${digest}, expected ${pointer.sha256}`);
  const files = untar(gunzipSync(archive));
  // The systems the app offers, published beside the catalog in the same build.
  const systems = await fetch(`${RELEASE}/distributions.toml`);
  if (!systems.ok) throw new Error(`distributions.toml: HTTP ${systems.status}`);
  files.set('distributions.toml', Buffer.from(await systems.arrayBuffer()));
  return { files, commit: pointer.commit };
}

// orchard replaces the catalog's assets in place when it publishes a new one: a build that reads
// them in that moment gets an error page or a pointer to a file not uploaded yet. It tries again.
async function download(): Promise<{ files: Map<string, Buffer>; commit?: string }> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await downloadOnce();
    } catch (error) {
      if (attempt === 5) throw error;
      console.warn(`catalog download, attempt ${attempt}: ${(error as Error).message}; again in ${attempt * 10} s`);
      await new Promise((resolve) => setTimeout(resolve, attempt * 10_000));
    }
  }
}

function local(root: string): { files: Map<string, Buffer> } {
  const files = new Map<string, Buffer>();
  for (const name of ['features.toml', 'methods.toml', 'routes.toml', 'distributions.toml']) files.set(name, readFileSync(join(root, name)));
  for (const name of readdirSync(join(root, 'chips'))) files.set(`chips/${name}`, readFileSync(join(root, 'chips', name)));
  for (const board of readdirSync(join(root, 'devices'))) {
    for (const name of ['device.toml', 'boot.json', 'firmware.json', 'mediatek.toml']) {
      const path = join(root, 'devices', board, name);
      if (existsSync(path)) files.set(`devices/${board}/${name}`, readFileSync(path));
    }
  }
  return { files };
}

const slugify = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** The families, in the order the filters list them. Every device another maker made is Other. */
export const FAMILIES = ['iPad', 'iPhone', 'iPod touch', 'Apple TV', 'Other'] as const;
export type Family = (typeof FAMILIES)[number];
/** The family filters of the device lists: iPad and iPhone, and Other for the rest (iPod touch, Apple TV, other makers). */
export const FILTERS = ['iPad', 'iPhone', 'Other'] as const;
export const filterOf = (d: { family: Family }) => d.family === 'iPad' || d.family === 'iPhone' ? d.family : 'Other';
/** Apple's families: the ones with an install guide and a page of their own. */
export const APPLE_FAMILIES = FAMILIES.filter((f) => f !== 'Other');

/** A family's glyph in the device lists. */
export const glyphOf = (family: Family) => family === 'iPad' ? { name: 'tablet', size: 19 } : family === 'Apple TV' ? { name: 'tv', size: 19 }
  : family === 'Other' ? { name: 'cpu', size: 18 } : { name: 'smartphone', size: 16 };

/** The chip filter's value: Apple's chips by name (the A12X and A12Z under A12), every other maker's under Other. */
export const chipGroup = (d: Device) => d.family === 'Other' ? 'Other' : d.chip.name.replace(/[XZ]$/, '');

// A board without a maker is Apple's (device.toml names the maker of every other one).
function familyOf(maker: string | undefined, products: string[]): Family {
  if (maker && maker !== 'apple') return 'Other';
  const product = products[0] ?? '';
  if (product.startsWith('iPod')) return 'iPod touch';
  if (product.startsWith('iPhone')) return 'iPhone';
  if (product.startsWith('AppleTV')) return 'Apple TV';
  return 'iPad';
}

export function build(files: Map<string, Buffer>, commit?: string): Catalog {
  const text = (name: string) => files.get(name)!.toString('utf8');
  const labels = parse(text('features.toml')) as Record<string, string>;
  const methods = parse(text('methods.toml')) as Record<string, { boot_json: boolean; entries?: string[]; installs?: boolean }>;
  const installs = (method: string) => methods[method]?.installs ?? OLDER_INSTALLING_METHODS.has(method);
  const routesData = parse(text('routes.toml')) as any;
  const bootRoutes = Object.entries(routesData.boot ?? {}) as [string, any][];
  // orchard's own verdict per board (installs.json in the catalog, the matrix's Installs column): taken
  // as it is where present; older catalogs without it get the same rule worked out here.
  const verdicts: Record<string, { installs: State; tested_by?: string[] }> = files.has('installs.json') ? JSON.parse(text('installs.json')) : {};
  const chips: Chip[] = [...files.keys()].filter((n) => n.startsWith('chips/') && n.endsWith('.toml'))
    .map((n) => parse(text(n)) as unknown as Chip);
  const byCpid = new Map(chips.map((chip) => [chip.cpid, chip]));

  const devices: Device[] = [];
  for (const name of files.keys()) {
    const match = name.match(/^devices\/([^/]+)\/device\.toml$/);
    if (!match) continue;
    const profile = match[1];
    const d = parse(text(name)) as any;
    const silicon = byCpid.get(d.match?.dfu?.chip);
    if (!silicon) continue;
    // Apple sells one chip under two names (the T8027 is the iPad Pro 3's A12X and the iPad Pro 4's A12Z):
    // the board's chip_name says which.
    const chip: Chip = d.device.chip_name ? { ...silicon, name: d.device.chip_name } : silicon;
    const features: Record<string, State> = d.features ?? {};
    const bootJson = files.has(`devices/${profile}/boot.json`) ? JSON.parse(text(`devices/${profile}/boot.json`)) : { methods: {} };
    const usable = (d.boot?.methods ?? []).some((method: string) => installs(method)
      && (!methods[method]?.boot_json
        || (Array.isArray(bootJson.methods) ? bootJson.methods.includes(method) : method in (bootJson.methods ?? {}))));
    // A firmware recipe, or on another maker's board its peripheral firmware from the maker's update
    // ([firmware] in mediatek.toml beside it): tools/catalog/generate has_firmware.
    const update = files.has(`devices/${profile}/mediatek.toml`) ? parse(text(`devices/${profile}/mediatek.toml`)) as any : {};
    // Whether `orchard install` works on it: the install feature where the board has one (an install onto
    // a disk, as on the Fire TV Stick), else writing its own storage; as orchard's generator reads it.
    const install: State = features.install ?? features.storage_write ?? 'missing';
    const canInstall = 'kernel' in d && usable && ('firmware' in d || 'firmware' in update) && install !== 'missing';
    const fullName: string = d.device.name;
    const short: string = d.device.short_name ?? fullName;
    // A name can carry the chip, (S8000), where Apple used two foundries: show the foundry instead.
    const inParens = fullName.match(/\(([^)]+)\)\s*$/)?.[1] ?? '';
    const variant = /^[ST]\d{4}/i.test(inParens) ? (chip.foundry ?? '') : inParens;
    const model = short.replace(/\s*\([^)]*\)\s*$/, '');
    const glance: Record<string, State> = {};
    for (const column of GLANCE) glance[column.key] = 'kernel' in d ? combined(column.features.map((f) => features[f] ?? 'missing')) : 'missing';
    devices.push({
      profile,
      slug: slugify(`${model} ${variant}`) || profile,
      name: fullName, shortName: short, model, variant,
      family: familyOf(d.device.maker, d.device.apple_products ?? []),
      products: d.device.apple_products ?? [],
      modelNumbers: d.device.model_numbers ?? [],
      chip,
      inBuild: 'kernel' in d,
      installs: (verdicts[profile]?.installs ?? (canInstall ? install : 'missing')) === 'working',
      installState: verdicts[profile]?.installs ?? (canInstall ? install : 'missing'),
      supportLevel: Object.values(features).includes('working') ? 2 : 'kernel' in d && Object.values(features).includes('untested') ? 1 : 0,
      features, glance,
      testedBy: verdicts[profile]?.tested_by ?? d.support?.tested_by ?? [],
      arch: /armv7/.test(d.kernel?.platform ?? '') ? 'armv7' : 'aarch64',
      methods: d.boot?.methods ?? [],
      routes: bootRoutes.filter(([, route]) => !route.named && (route.fits ?? []).some((fit: any) => (fit.chips ?? []).includes(chip.soc))).map(([name]) => name),
    });
  }
  // Slugs must be unique: a clash keeps the board name.
  const seen = new Map<string, number>();
  for (const device of devices) seen.set(device.slug, (seen.get(device.slug) ?? 0) + 1);
  for (const device of devices) if (seen.get(device.slug)! > 1) device.slug = `${device.slug}-${device.profile}`;
  const access = Object.keys(routesData.access ?? {});
  const listed = files.has('distributions.toml') ? (parse(text('distributions.toml')) as any).distribution ?? [] : [];
  const systems: System[] = listed.map((s: any) => ({ id: s.id, name: s.name, architectures: s.architectures ?? ['aarch64', 'armv7'] }));
  return { devices, labels, chips, access, systems, commit };
}

// The order of orchard's device table (tools/catalog/generate, render_glance): by chip
// generation and its suffix (A8, A8X, A9 …), then by the device's name.
const chipOrder = (chip: Chip): [number, string] => {
  const m = chip.name.match(/^A(\d+)(.*)/);
  // Apple's A chips in their order; every other maker's chip after them, by name.
  return m ? [Number(m[1]), m[2]] : [Infinity, chip.name];
};
// Devices where something works or should work first, then those Orchard only describes; each group in
// chip order.
// A state as the lists show it: works, should work (a driver exists, nobody has tried it), not yet.
export const look = (state: State) => (state === 'working' ? 'on' : state === 'untested' ? 'maybe' : 'off');
export const LOOK_LABEL: Record<string, string> = { on: 'works', maybe: 'should work, untested', off: 'not yet' };
// The tooltip of a feature icon: "Sound: should work".
const TIP_STATE: Record<string, string> = { on: 'works', maybe: 'should work', off: 'not yet' };
export const tip = (label: string, state: State) => `${label}: ${TIP_STATE[look(state)]}`;
// Most complete support first: tested installs, then how many of the glance features work, then how
// many should work; chip order breaks ties.
export function byCompleteness(a: Device, b: Device): number {
  const score = (d: Device) => {
    const states = Object.values(d.glance);
    return (d.installState === 'working' ? 1000 : d.installState === 'untested' ? 500 : 0)
      + states.filter((s) => s === 'working').length * 10 + states.filter((s) => s === 'untested').length;
  };
  return score(b) - score(a) || byChip(a, b);
}

export function bySupportThenChip(a: Device, b: Device): number {
  return Number(b.supportLevel > 0) - Number(a.supportLevel > 0) || byChip(a, b);
}

export function byChip(a: Device, b: Device): number {
  const [an, as] = chipOrder(a.chip), [bn, bs] = chipOrder(b.chip);
  return an - bn || (as < bs ? -1 : as > bs ? 1 : 0) || (a.shortName < b.shortName ? -1 : a.shortName > b.shortName ? 1 : 0)
    || a.chip.name.localeCompare(b.chip.name) || (a.chip.foundry ?? '').localeCompare(b.chip.foundry ?? '');
}

let cached: Promise<Catalog> | undefined;
export function catalog(): Promise<Catalog> {
  cached ??= (async () => {
    const source = process.env.ORCHARD_DATA ? local(process.env.ORCHARD_DATA) : await download();
    return build(source.files, (source as any).commit);
  })();
  return cached;
}

// Which of the installer's four device drawings a product is, by its button layout. The rule of
// OrchardLinux/tools runtime layout(), with every model without a Home button: the iPhone X and
// iPhone 11 and later except the SE models, the 2018 and later iPad Pros (iPad8,x) and iPad13,x on.
// Apple TVs get the installer's box and Siri Remote.
export type Frame = 'ipad-home' | 'ipad-no-home' | 'iphone-home' | 'iphone-no-home' | 'apple-tv' | 'fire-tv' | 'galaxy-s5';
// Boards of other makers that the installer draws, by board: the Fire TV Stick (Model::FireTvStick).
const OTHER_FRAMES: Record<string, Frame> = { tank: 'fire-tv', klte: 'galaxy-s5' };
/** A device's drawing: Apple's by product, another maker's by board. */
export const frameOfDevice = (d: { products: string[]; profile: string }): Frame | null => frameOf(d.products) ?? OTHER_FRAMES[d.profile] ?? null;
/** A device's glyph in the lists: a TV for the ones the installer draws as a TV (Apple TV, Fire TV Stick), else its family's. */
// Another maker's boards by what they are, for their glyph: the Fire TV Stick is a TV, the Galaxy S5 a phone.
const OTHER_GLYPHS: Record<string, Family> = { tank: 'Apple TV', klte: 'iPhone' };
export const glyphFor = (d: Device) => glyphOf(d.family === 'Other' ? OTHER_GLYPHS[d.profile] ?? 'Other' : d.family);
/** The chip as the lists show it: Apple's by name, every other maker's as Other (its page names it). */
export const chipShown = (d: Device) => d.family === 'Other' ? 'Other' : d.chip.name;
export function frameOf(products: string[]): Frame | null {
  const product = products[0] ?? '';
  if (product.startsWith('AppleTV')) return 'apple-tv';
  const [, family, generation] = product.match(/^(iPhone|iPad|iPod)(\d+),/) ?? [];
  const g = Number(generation);
  if (family === 'iPhone') {
    const homeless = ['iPhone10,3', 'iPhone10,6'].includes(product) || (g >= 11 && !['iPhone12,8', 'iPhone14,6'].includes(product));
    return homeless ? 'iphone-no-home' : 'iphone-home';
  }
  if (family === 'iPod') return 'iphone-home';
  // No Apple product (another maker's device): no Apple frame to draw.
  if (family !== 'iPad') return null;
  return g === 8 || g >= 13 ? 'ipad-no-home' : 'ipad-home';
}

// A board as Apple writes it: J71b, N841, J72t.
export const boardLabel = (profile: string) => profile.toUpperCase().replace(/^([A-Z]+\d+)([A-Z]*)$/, (_, a, b) => a + b.toLowerCase());

// A device's description for search results and link previews, from its states.
export function describe(d: Device): string {
  const list = (items: string[]) => items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items.at(-1)}` : items[0];
  const by = (state: State) => GLANCE.filter((g) => d.glance[g.key] === state).map((g) => ['GPU', 'Wi-Fi', 'Bluetooth'].includes(g.label) ? g.label : g.label.toLowerCase());
  const install = d.installState === 'working' || d.installState === 'untested' ? 'installs' : d.supportLevel === 2 ? 'runs' : d.inBuild ? 'in the build' : 'identity and boot data';
  const parts = [`Linux on the ${d.name} (${d.chip.name}): ${install}`];
  const works = by('working');
  if (works.length) parts.push(`${list(works)} ${works.length > 1 ? 'work' : 'works'}`);
  return parts.join('; ') + '.';
}

export const chipLabel = (chip: Chip) => (chip.foundry ? `${chip.name}, ${chip.foundry}` : chip.name);
