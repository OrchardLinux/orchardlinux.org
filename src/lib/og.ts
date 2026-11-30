// Share cards (1200×630) made at build time from the catalog: one per device, and the device list's.
// Satori lays the card out as SVG, resvg turns it into a PNG. The design is the Pen file's
// "OG · Device" and "OG · Devices" frames.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { GLANCE, boardLabel, chipLabel, type Device, type State } from './catalog';
import { frameSvg } from './frame';
import pearSvg from '../../public/brand/pear-mono.svg?raw';

const require = createRequire(import.meta.url);
const font = (pkg: string, file: string) => readFileSync(require.resolve(`${pkg}/files/${file}`));
const FONTS = [
  { name: 'Source Sans 3', data: font('@fontsource/source-sans-3', 'source-sans-3-latin-400-normal.woff'), weight: 400 as const },
  { name: 'Source Sans 3', data: font('@fontsource/source-sans-3', 'source-sans-3-latin-600-normal.woff'), weight: 600 as const },
  { name: 'JetBrains Mono', data: font('@fontsource/jetbrains-mono', 'jetbrains-mono-latin-400-normal.woff'), weight: 400 as const },
];
const C = { bg: '#1a1b26', bright: '#e6ebff', fg: '#c0caf5', muted: '#8088b0', comment: '#565f89', blue: '#7aa2f7', maybe: 'rgba(187,154,247,0.62)', off: '#2f3549' };
const STATE_COLOR: Record<State, string> = { working: C.blue, untested: C.maybe, missing: C.off, none: C.off };

const dataUri = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
const icon = (name: string, color: string) => dataUri(
  readFileSync(require.resolve(`lucide-static/icons/${name}.svg`), 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/currentColor/g, color));
const PEAR = dataUri(pearSvg);

type Node = { type: string; props: Record<string, any> };
const h = (type: string, style: Record<string, any>, children?: any, extra: Record<string, any> = {}): Node =>
  ({ type, props: { style: { display: 'flex', ...style }, children, ...extra } });
const text = (content: string, style: Record<string, any>) => h('div', style, content);

function shell(path: string, body: Node[]): Node {
  return h('div', { width: 1200, height: 630, background: C.bg, position: 'relative', fontFamily: 'Source Sans 3' }, [
    h('div', { position: 'absolute', left: 64, top: 56, alignItems: 'center', gap: 12 }, [
      h('img', {}, undefined, { src: PEAR, width: 20, height: 30 }),
      text('Orchard Linux', { color: C.bright, fontSize: 22, fontWeight: 600 }),
    ]),
    ...body,
    h('div', { position: 'absolute', left: 64, top: 560, fontFamily: 'JetBrains Mono', fontSize: 18 }, [
      text('orchardlinux.org', { color: C.muted }), text(path, { color: C.blue }),
    ]),
  ]);
}

async function png(node: Node): Promise<Buffer> {
  const svg = await satori(node as any, { width: 1200, height: 630, fonts: FONTS });
  return Buffer.from(new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng());
}

/** What a device card shows, so its address changes when its data does (link previews are cached). */
export function deviceCardPath(d: Device): string {
  const facts = JSON.stringify([d.name, d.chip.name, d.profile, d.glance, d.installState, d.products]);
  return `/og/devices/${d.slug}-${createHash('sha256').update(facts).digest('hex').slice(0, 8)}.png`;
}

export function deviceCard(d: Device): Promise<Buffer> {
  const order = ['touch', 'gpu', 'wifi', 'bluetooth', 'sound', 'charging', 'sleep', 'rotation'];
  const cells = order.map((key) => GLANCE.find((g) => g.key === key)!).map((g) => {
    const state = d.glance[g.key];
    return h('div', { width: 165, alignItems: 'center', gap: 10 }, [
      h('img', {}, undefined, { src: icon(g.icon, STATE_COLOR[state]), width: 26, height: 26 }),
      text(g.label, { color: state === 'working' ? C.fg : C.comment, fontSize: 20 }),
    ]);
  });
  const install = d.installState === 'working' ? ['Installs', C.blue] : d.installState === 'untested' ? ['Should install, untested', C.maybe] : ['Not installable yet', C.off];
  return png(shell(`/devices/${d.slug}`, [
    h('img', { position: 'absolute', left: 96, top: 110 }, undefined, { src: dataUri(frameSvg(d)), width: 290, height: 400 }),
    h('div', { position: 'absolute', left: 480, top: 140, width: 680, flexDirection: 'column' }, [
      text(d.model, { color: C.bright, fontSize: d.model.length > 14 ? 60 : 76, fontWeight: 600, letterSpacing: -2, lineHeight: 1 }),
      text([d.variant, chipLabel(d.chip), `board ${boardLabel(d.profile)}`].filter(Boolean).join(' · '), { color: C.muted, fontSize: 26, marginTop: 8 }),
      h('div', { flexWrap: 'wrap', rowGap: 14, marginTop: 44, width: 660 }, cells),
      h('div', { alignItems: 'center', gap: 10, marginTop: 40 }, [
        h('div', { width: 12, height: 12, background: install[1] }), text(install[0], { color: C.bright, fontSize: 24, fontWeight: 600 }),
      ]),
    ]),
  ]));
}

export function devicesCard(stats: [string, string][]): Promise<Buffer> {
  return png(shell('/devices', [
    text('Devices', { position: 'absolute', left: 64, top: 150, color: C.bright, fontSize: 76, fontWeight: 600, letterSpacing: -2 }),
    text('Every iPad and iPhone Orchard knows, and what works on each.', { position: 'absolute', left: 64, top: 248, color: C.muted, fontSize: 26 }),
    h('div', { position: 'absolute', left: 64, top: 330, gap: 72 }, stats.map(([n, l]) => h('div', { flexDirection: 'column', gap: 2 }, [
      text(n, { color: C.bright, fontSize: 64, fontWeight: 600, letterSpacing: -1.5 }), text(l, { color: C.muted, fontSize: 22 }),
    ]))),
  ]));
}
