// The device catalog, as orchard publishes it for its CLI: the `catalog-v1` release of
// OrchardLinux/orchard holds catalog.json, a pointer naming one tar.gz of the raw board data
// (devices/*/device.toml, boot.json, chips/*.toml, features.toml, methods.toml, routes.toml).
// Nothing here is maintained by hand: every page that shows a device reads it from this.
//
// ORCHARD_DATA=/path/to/orchard reads the same files from a checkout instead (offline work).
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'smol-toml';

const RELEASE = 'https://github.com/OrchardLinux/orchard/releases/download/catalog-v1';

// The boot methods the orchard CLI implements; a board installs only through one of them.
// Same set as tools/catalog/generate IMPLEMENTED_METHODS in OrchardLinux/orchard.
const IMPLEMENTED_METHODS = new Set(['checkm8-pongo', 'custom-dfu-recovery', 'recovery-autogo']);

export type State = 'working' | 'untested' | 'missing' | 'none';

// The at-a-glance columns, as orchard's matrix defines them: several features must all work.
export const GLANCE: { key: string; label: string; icon: string; features: string[] }[] = [
  { key: 'gpu', label: 'GPU', icon: 'cpu', features: ['gpu_desktop'] },
  { key: 'touch', label: 'Touch', icon: 'hand', features: ['touch'] },
  { key: 'wifi', label: 'Wi-Fi', icon: 'wifi', features: ['wifi'] },
  { key: 'bluetooth', label: 'Bluetooth', icon: 'bluetooth', features: ['bluetooth_input'] },
  { key: 'sound', label: 'Sound', icon: 'volume-2', features: ['audio_output'] },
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
  model: string;            // iPad 6
  variant: string;          // Wi-Fi
  family: 'iPad' | 'iPhone' | 'iPod touch';
  products: string[];       // iPad7,5
  chip: Chip;
  inBuild: boolean;         // orchard builds a kernel for it
  installs: boolean;        // every install requirement is met and storage writes work
  features: Record<string, State>;
  glance: Record<string, State>;
  testedBy: string[];
  routes: string[];         // boot routes its chip takes, in orchard's order
  released?: string;        // launch date: the first iOS Apple published for it (YYYY-MM-DD)
}

export interface Catalog {
  devices: Device[];
  labels: Record<string, string>;
  chips: Chip[];
  commit?: string;
}

function combined(states: State[]): State {
  for (const state of ['missing', 'untested', 'none'] as State[]) if (states.includes(state)) return state;
  return 'working';
}

function untar(data: Buffer): Map<string, Buffer> {
  const files = new Map<string, Buffer>();
  for (let at = 0; at + 512 <= data.length;) {
    const header = data.subarray(at, at + 512);
    const name = header.subarray(0, 100).toString('utf8').replace(/\0.*$/s, '');
    if (!name) break;
    const size = parseInt(header.subarray(124, 136).toString('utf8').replace(/\0.*$/s, '').trim(), 8) || 0;
    files.set(name, data.subarray(at + 512, at + 512 + size));
    at += 512 + Math.ceil(size / 512) * 512;
  }
  return files;
}

async function download(): Promise<{ files: Map<string, Buffer>; commit?: string }> {
  const pointer = await (await fetch(`${RELEASE}/catalog.json`)).json();
  const response = await fetch(`${RELEASE}/${pointer.file}`);
  if (!response.ok) throw new Error(`catalog ${pointer.file}: HTTP ${response.status}`);
  const archive = Buffer.from(await response.arrayBuffer());
  const digest = createHash('sha256').update(archive).digest('hex');
  if (digest !== pointer.sha256) throw new Error(`catalog ${pointer.file}: sha256 ${digest}, expected ${pointer.sha256}`);
  return { files: untar(gunzipSync(archive)), commit: pointer.commit };
}

function local(root: string): { files: Map<string, Buffer> } {
  const files = new Map<string, Buffer>();
  for (const name of ['features.toml', 'methods.toml', 'routes.toml']) files.set(name, readFileSync(join(root, name)));
  for (const name of readdirSync(join(root, 'chips'))) files.set(`chips/${name}`, readFileSync(join(root, 'chips', name)));
  for (const board of readdirSync(join(root, 'devices'))) {
    for (const name of ['device.toml', 'boot.json', 'firmware.json']) {
      const path = join(root, 'devices', board, name);
      if (existsSync(path)) files.set(`devices/${board}/${name}`, readFileSync(path));
    }
  }
  return { files };
}

const slugify = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function familyOf(products: string[]): Device['family'] {
  const product = products[0] ?? '';
  if (product.startsWith('iPod')) return 'iPod touch';
  if (product.startsWith('iPhone')) return 'iPhone';
  return 'iPad';
}

export function build(files: Map<string, Buffer>, commit?: string): Catalog {
  const text = (name: string) => files.get(name)!.toString('utf8');
  const labels = parse(text('features.toml')) as Record<string, string>;
  const methods = parse(text('methods.toml')) as Record<string, { boot_json: boolean }>;
  const routesData = parse(text('routes.toml')) as any;
  const chips: Chip[] = [...files.keys()].filter((n) => n.startsWith('chips/') && n.endsWith('.toml'))
    .map((n) => parse(text(n)) as unknown as Chip);
  const byCpid = new Map(chips.map((chip) => [chip.cpid, chip]));
  const bootRoutes = Object.entries(routesData.boot ?? {}) as [string, any][];

  const devices: Device[] = [];
  for (const name of files.keys()) {
    const match = name.match(/^devices\/([^/]+)\/device\.toml$/);
    if (!match) continue;
    const profile = match[1];
    const d = parse(text(name)) as any;
    const chip = byCpid.get(d.match?.dfu?.chip);
    if (!chip) continue;
    const features: Record<string, State> = d.features ?? {};
    const bootJson = files.has(`devices/${profile}/boot.json`) ? JSON.parse(text(`devices/${profile}/boot.json`)) : { methods: {} };
    const usable = (d.boot?.methods ?? []).some((method: string) => IMPLEMENTED_METHODS.has(method)
      && (!methods[method]?.boot_json
        || (Array.isArray(bootJson.methods) ? bootJson.methods.includes(method) : method in (bootJson.methods ?? {}))));
    const canInstall = 'kernel' in d && usable && 'firmware' in d && (features.storage_write ?? 'missing') !== 'missing';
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
      name: fullName, model, variant,
      family: familyOf(d.device.apple_products ?? []),
      products: d.device.apple_products ?? [],
      chip,
      inBuild: 'kernel' in d,
      installs: canInstall && features.storage_write === 'working',
      features, glance,
      testedBy: d.support?.tested_by ?? [],
      routes: bootRoutes.filter(([, route]) => !route.named && (route.fits ?? []).some((fit: any) => (fit.chips ?? []).includes(chip.soc)))
        .map(([routeName]) => routeName),
    });
  }
  // Slugs must be unique: a clash keeps the board name.
  const seen = new Map<string, number>();
  for (const device of devices) seen.set(device.slug, (seen.get(device.slug) ?? 0) + 1);
  for (const device of devices) if (seen.get(device.slug)! > 1) device.slug = `${device.slug}-${device.profile}`;
  return { devices, labels, chips, commit };
}

// Chronological: by launch date, oldest first; family and model name only break ties.
const FAMILY_ORDER = ['iPad', 'iPhone', 'iPod touch'];
const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
export function byRelease(a: Device, b: Device): number {
  return (a.released ?? '9999').localeCompare(b.released ?? '9999')
    || FAMILY_ORDER.indexOf(a.family) - FAMILY_ORDER.indexOf(b.family)
    || collator.compare(a.model, b.model) || collator.compare(a.variant, b.variant) || collator.compare(a.profile, b.profile);
}

// A device's launch date is the release date of the first iOS Apple published for its product
// identifiers, as api.ipsw.me lists them (orchard's catalog generator reads the same service).
// The iPad 6 (iPad7,5): iOS 11.3 on 2018-03-28; Apple launched it on 2018-03-27. The iPad 2: iOS 4.3
// uploaded 2011-03-03, launched 2011-03-11.
async function firstRelease(product: string): Promise<string | undefined> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(`https://api.ipsw.me/v4/device/${encodeURIComponent(product)}?type=ipsw`,
        { headers: { 'User-Agent': 'orchardlinux.org site build' }, signal: AbortSignal.timeout(15000) });
      if (response.status === 404) return undefined;
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      // Older firmware has no release date there, only Apple's upload date of the file: take that then.
      const dates = ((await response.json()).firmwares ?? []).map((f: any) => f.releasedate ?? f.uploaddate).filter(Boolean).sort();
      return dates[0]?.slice(0, 10);
    } catch (error) {
      if (attempt === 2) throw new Error(`api.ipsw.me ${product}: ${error}`);
      await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
    }
  }
}

async function addReleases(devices: Device[]): Promise<void> {
  const products = [...new Set(devices.flatMap((d) => d.products))];
  const dates = new Map<string, string | undefined>();
  for (let i = 0; i < products.length; i += 8) {
    await Promise.all(products.slice(i, i + 8).map(async (p) => dates.set(p, await firstRelease(p))));
  }
  for (const device of devices) {
    device.released = device.products.map((p) => dates.get(p)).filter(Boolean).sort()[0];
  }
}

let cached: Promise<Catalog> | undefined;
export function catalog(): Promise<Catalog> {
  cached ??= (async () => {
    const source = process.env.ORCHARD_DATA ? local(process.env.ORCHARD_DATA) : await download();
    const result = build(source.files, (source as any).commit);
    await addReleases(result.devices);
    return result;
  })();
  return cached;
}

export const chipLabel = (chip: Chip) => (chip.foundry ? `${chip.name}, ${chip.foundry}` : chip.name);
