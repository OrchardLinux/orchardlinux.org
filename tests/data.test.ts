import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from '../src/lib/catalog.ts';
import { highlights } from '../src/lib/releases.ts';

const files = (entries: Record<string, string>) => new Map(Object.entries(entries).map(([k, v]) => [k, Buffer.from(v)]));
const base = {
  'features.toml': 'storage_write = "Internal storage write"\ntouch = "Touchscreen"\n',
  'methods.toml': '["checkm8-pongo"]\nentries = ["palera1n", "checkra1n"]\nboot_json = false\n["custom-dfu-recovery"]\nboot_json = true\n',
  'routes.toml': '[boot.palera1n]\nfits = [{ chips = ["t8010"] }]\n[boot.autogo]\nnamed = true\nfits = [{ chips = ["t8010"] }]\n',
  'chips/t8010.toml': 'cpid = 0x8010\nname = "A10"\nsoc = "t8010"\n',
  'chips/s8000.toml': 'cpid = 0x8000\nname = "A9"\nsoc = "s8000"\nfoundry = "Samsung"\n',
};
const board = (name: string, extra: string) => `[device]\nname = "${name}"\napple_products = ["iPad7,5"]\n[match.dfu]\nchip = 0x8010\n${extra}`;

test('a board installs only with a kernel, an implemented boot method, firmware and writable storage', () => {
  const ready = board('iPad 6 (Wi-Fi)', '[kernel]\nplatform = "apple-16k"\n[boot]\nmethods = ["checkm8-pongo"]\n[firmware]\nrecipe = "firmware.json"\n[features]\nstorage_write = "working"\ntouch = "working"\n[support]\ntested_by = ["someone"]\n');
  const known = board('iPad 6 (Cellular)', '');
  const c = build(files({ ...base, 'devices/j71b/device.toml': ready, 'devices/j72b/device.toml': known }));
  const six = c.devices.find((d) => d.profile === 'j71b')!;
  assert.equal(six.installs, true);
  assert.equal(six.slug, 'ipad-6-wi-fi');
  assert.equal(six.model, 'iPad 6');
  assert.equal(six.variant, 'Wi-Fi');
  assert.deepEqual(six.routes, ['palera1n']);
  assert.equal(six.glance.touch, 'working');
  assert.equal(six.glance.wifi, 'missing');
  const cell = c.devices.find((d) => d.profile === 'j72b')!;
  assert.equal(cell.installs, false);
  assert.equal(cell.inBuild, false);
});

test('a boot method that needs boot.json counts only when the board lists it there', () => {
  const d = board('iPad 6 (Wi-Fi)', '[kernel]\n[boot]\nmethods = ["custom-dfu-recovery"]\n[firmware]\n[features]\nstorage_write = "working"\n');
  const without = build(files({ ...base, 'devices/j71b/device.toml': d, 'devices/j71b/boot.json': '{"methods": {}}' }));
  assert.equal(without.devices[0].installs, false);
  const withIt = build(files({ ...base, 'devices/j71b/device.toml': d, 'devices/j71b/boot.json': '{"methods": {"custom-dfu-recovery": {}}}' }));
  assert.equal(withIt.devices[0].installs, true);
});

test('a chip in the name shows as its foundry', () => {
  const d = `[device]\nname = "iPhone 6s+ (S8000)"\nshort_name = "iPhone 6s Plus"\napple_products = ["iPhone8,2"]\n[match.dfu]\nchip = 0x8000\n`;
  const c = build(files({ ...base, 'devices/n66/device.toml': d }));
  assert.equal(c.devices[0].model, 'iPhone 6s Plus');
  assert.equal(c.devices[0].variant, 'Samsung');
  assert.equal(c.devices[0].family, 'iPhone');
});

test("a board's chip_name is the chip's name on it, where Apple sells one chip under two names", () => {
  const two = { ...base, 'chips/t8027.toml': 'cpid = 0x8027\nname = "A12X"\nsoc = "t8027"\n' };
  const pro = (name: string, extra: string) => `[device]\nname = "${name}"\napple_products = ["iPad8,9"]\n${extra}[match.dfu]\nchip = 0x8027\n`;
  const c = build(files({ ...two, 'devices/j417/device.toml': pro('iPad Pro 4 (11-inch, Wi-Fi)', 'chip_name = "A12Z"\n'),
    'devices/j317/device.toml': pro('iPad Pro 3 (11-inch, Wi-Fi)', '') }));
  assert.equal(c.devices.find((d) => d.profile === 'j417')!.chip.name, 'A12Z');
  assert.equal(c.devices.find((d) => d.profile === 'j417')!.chip.soc, 't8027');
  assert.equal(c.devices.find((d) => d.profile === 'j317')!.chip.name, 'A12X');
  assert.equal(c.chips.find((chip) => chip.soc === 't8027')!.name, 'A12X');
});

test('news takes the first sentence of each point, wrapped lines joined', () => {
  const body = 'Built on orchard 0.3.16.\n\n### Desktop\n\n- Rebooting shows its notice before the\n  desktop goes. More detail here.\n- About shows the `version`.\n- A third.\n';
  assert.deepEqual(highlights(body), ['Rebooting shows its notice before the desktop goes.', 'About shows the version.']);
});

test("devices sort like orchard's device table: chip, then name", async () => {
  const { byChip } = await import('../src/lib/catalog.ts');
  const d = (shortName: string, chip: string) => ({ family: 'iPad', model: shortName, shortName, variant: '', profile: shortName, chip: { name: chip } }) as any;
  const sorted = [d('iPad 6', 'A10'), d('iPad Air 2', 'A8X'), d('iPad mini 4', 'A8'), d('iPad Air', 'A7'), d('iPad 5', 'A9'), d('iPad 7', 'A10')]
    .sort(byChip).map((x) => x.shortName);
  assert.deepEqual(sorted, ['iPad Air', 'iPad mini 4', 'iPad Air 2', 'iPad 5', 'iPad 6', 'iPad 7']);
});

test('devices where anything works come first, each group in chip order', async () => {
  const { bySupportThenChip } = await import('../src/lib/catalog.ts');
  const d = (shortName: string, chip: string, works: boolean) => ({ shortName, chip: { name: chip }, supportLevel: works ? 2 : 0 }) as any;
  const sorted = [d('iPhone 8', 'A11', false), d('iPad 6', 'A10', true), d('iPad 2', 'A5', false), d('iPad Air', 'A7', true)]
    .sort(bySupportThenChip).map((x) => x.shortName);
  assert.deepEqual(sorted, ['iPad Air', 'iPad 6', 'iPad 2', 'iPhone 8']);
});

test('should work sorts together with works, in chip order', async () => {
  const { bySupportThenChip } = await import('../src/lib/catalog.ts');
  const d = (shortName: string, chip: string, supportLevel: number) => ({ shortName, chip: { name: chip }, supportLevel }) as any;
  const sorted = [d('iPad 6', 'A10', 2), d('iPad 5 Cellular', 'A9', 1), d('iPad 2', 'A5', 0), d('iPad Air', 'A7', 2)]
    .sort(bySupportThenChip).map((x) => x.shortName);
  assert.deepEqual(sorted, ['iPad Air', 'iPad 5 Cellular', 'iPad 6', 'iPad 2']);
});

test('each product gets the drawing of its button layout', async () => {
  const { frameOf } = await import('../src/lib/catalog.ts');
  assert.equal(frameOf(['iPhone11,8']), 'iphone-no-home');   // iPhone XR
  assert.equal(frameOf(['iPhone10,3']), 'iphone-no-home');   // iPhone X
  assert.equal(frameOf(['iPhone10,2']), 'iphone-home');      // iPhone 8 Plus
  assert.equal(frameOf(['iPhone12,8']), 'iphone-home');      // iPhone SE 2020
  assert.equal(frameOf(['iPod7,1']), 'iphone-home');
  assert.equal(frameOf(['iPad7,5']), 'ipad-home');           // iPad 6
  assert.equal(frameOf(['iPad11,6']), 'ipad-home');          // iPad 8
  assert.equal(frameOf(['iPad8,1']), 'ipad-no-home');        // iPad Pro 11-inch
});

test("how a device starts is the routes routes.toml gives its chip", async () => {
  const { build } = await import('../src/lib/catalog.ts');
  const f = (entries: Record<string, string>) => new Map(Object.entries(entries).map(([k, v]) => [k, Buffer.from(v)]));
  const c = build(f({ 'features.toml': '', 'methods.toml': '',
    'routes.toml': '[boot.palera1n]\nfits = [{ chips = ["t8010"] }]\n[boot.ibss]\nfits = [{ chips = ["t8010", "t8020"] }]\n[boot.autogo]\nnamed = true\nfits = [{ chips = ["t8010"] }]\n',
    'chips/t8010.toml': 'cpid = 0x8010\nname = "A10"\nsoc = "t8010"\n', 'chips/t8020.toml': 'cpid = 0x8020\nname = "A12"\nsoc = "t8020"\n',
    'devices/n841/device.toml': '[device]\nname = "iPhone XR"\napple_products = ["iPhone11,8"]\n[match.dfu]\nchip = 0x8020\n',
    'devices/j71b/device.toml': '[device]\nname = "iPad 6 (Wi-Fi)"\napple_products = ["iPad7,5"]\n[match.dfu]\nchip = 0x8010\n' }));
  assert.deepEqual(c.devices.find((d) => d.profile === 'n841')!.routes, ['ibss']);
  assert.deepEqual(c.devices.find((d) => d.profile === 'j71b')!.routes, ['palera1n', 'ibss']);
});

test('the device check puts the most complete support first', async () => {
  const { byCompleteness } = await import('../src/lib/catalog.ts');
  const d = (shortName: string, chip: string, installState: string, glance: Record<string, string>) => ({ shortName, chip: { name: chip }, installState, glance }) as any;
  const sorted = [
    d('iPhone X', 'A11', 'working', { touch: 'working' }),
    d('iPad 5 Cellular', 'A9', 'untested', { touch: 'untested', wifi: 'untested' }),
    d('iPad 6', 'A10', 'working', { touch: 'working', wifi: 'working', gpu: 'working' }),
    d('iPad Air', 'A7', 'working', { touch: 'working', wifi: 'working', gpu: 'missing' }),
  ].sort(byCompleteness).map((x) => x.shortName);
  assert.deepEqual(sorted, ['iPad 6', 'iPad Air', 'iPhone X', 'iPad 5 Cellular']);
});

test('icon colors follow the changed roles as Omarchy derives them', async () => {
  const { fill, withEdits, themeLines } = await import('../src/lib/iconcolors.ts');
  const tokyo = { icon_main: '#7aa2f7', icon_main_end: '#8faef6', icon_paper: '#c0caf5', icon_shadow: '#0e0e14', icon_contrast: '#0e0e14', icon_mark: '#bb9af7' };
  assert.equal(fill('<rect fill="{{ icon_main }}" stroke="{{icon_mark}}" x="{{ other }}"/>', tokyo), '<rect fill="#7aa2f7" stroke="#bb9af7" x="{{ other }}"/>');
  // omarchy-theme-icon-palette: the gradient's end is the main color 30% toward the paper, unless set.
  assert.equal(withEdits(tokyo, { icon_paper: '#c0caf5' }, false).icon_main_end, '#8faef6'); // Tokyo Night's own, as Omarchy prints it
  assert.equal(withEdits(tokyo, { icon_main: '#ff9e64' }, false).icon_main_end, '#ecab90');
  assert.equal(withEdits(tokyo, { icon_main: '#ff9e64', icon_main_end: '#000000' }, false).icon_main_end, '#000000');
  assert.equal(withEdits(tokyo, { icon_shadow: '#101010' }, false).icon_contrast, '#101010');
  assert.equal(withEdits(tokyo, { icon_shadow: '#101010' }, true).icon_contrast, '#0e0e14');
  assert.deepEqual(themeLines({ icon_mark: '#ff9e64', icon_main: '#123456' }), ['icon_main = "#123456"', 'icon_mark = "#ff9e64"']);
});

test('a dropped file redraws the icon of its name', async () => {
  const { iconName } = await import('../src/lib/iconcolors.ts');
  assert.equal(iconName('folio.svg.tpl'), 'folio');
  assert.equal(iconName('com.mitchellh.ghostty.svg'), 'com.mitchellh.ghostty');
});

test('a tar entry with a long name keeps the start of its path in the ustar prefix', async () => {
  const { untar } = await import('../src/lib/catalog.ts');
  const header = Buffer.alloc(512);
  header.write('icon.svg.tpl', 0);
  header.write('00000000003\0', 124);
  header.write('0', 156);
  header.write('ustar\0', 257);
  header.write('omarchy-4.6.0/icons/papercraft', 345);
  const files = untar(Buffer.concat([header, Buffer.from('abc'.padEnd(512, '\0')), Buffer.alloc(1024)]));
  assert.equal(files.get('omarchy-4.6.0/icons/papercraft/icon.svg.tpl')?.toString(), 'abc');
});

test("orchard's published install verdict (installs.json) decides over the rule worked out here", () => {
  const known = board('iPad 6 (Cellular)', '');
  const c = build(files({ ...base, 'devices/j72b/device.toml': known,
    'installs.json': JSON.stringify({ j72b: { installs: 'working', tested_by: ['henrikklee'] } }) }));
  const cell = c.devices.find((d) => d.profile === 'j72b')!;
  assert.equal(cell.installs, true);
  assert.equal(cell.installState, 'working');
  assert.deepEqual(cell.testedBy, ['henrikklee']);
});
