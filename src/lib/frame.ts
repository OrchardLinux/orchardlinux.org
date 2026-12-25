// The installer's device drawing (OrchardLinux/tools crates/app/src/device.rs): one line drawing per
// button layout, in its 290×400 frame, the screen lit, the Orchard pear faint on it. One source for
// the device pages and their share cards.
import { frameOfDevice, type Device } from './catalog';
import fireCable from '../assets/devices/firetv-cable.svg?raw';
import pearSvg from '../../public/brand/pear-mono.svg?raw';

const BODY = '#1f2230', LINE = '#414868', SCREEN = '#22263a', SCREEN_LINE = 'rgba(122,162,247,0.25)';
// The notched screen of iPhones without a Home button, from the installer's notch-screen-fill.svg.
const NOTCH = 'M24 0h10.5q2 0 2 2v6q0 12 12 12h64q12 0 12-12v-6q0-2 2-2h10.5q24 0 24 24v299q0 24-24 24h-113q-24 0-24-24v-299q0-24 24-24z';
// The pear's shapes, coloured as the installer colours its screen glyphs: #c0caf5 at 40%.
const PEAR = pearSvg.replace(/^<svg[^>]*>|<\/svg>\s*$/g, '').replace(/fill="#ffffff"/g, 'fill="#c0caf5" fill-opacity="0.4"');

const rect = (x: number, y: number, w: number, h: number, r: number, fill: string, stroke?: string) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"${stroke ? ` stroke="${stroke}"` : ''}/>`;
const circle = (cx: number, cy: number, r: number, attrs: string) => `<circle cx="${cx}" cy="${cy}" r="${r}" ${attrs}/>`;
// A rectangle with one radius for its top corners and another for its bottom ones.
const box = (x: number, y: number, w: number, h: number, top: number, bottom: number, fill: string, stroke: string) => {
  const r = x + w, b = y + h;
  return `<path d="M${x + top} ${y}H${r - top}A${top} ${top} 0 0 1 ${r} ${y + top}V${b - bottom}A${bottom} ${bottom} 0 0 1 ${r - bottom} ${b}H${x + bottom}A${bottom} ${bottom} 0 0 1 ${x} ${b - bottom}V${y + top}A${top} ${top} 0 0 1 ${x + top} ${y}Z" fill="${fill}" stroke="${stroke}"/>`;
};
const SEAM = '#2f334d';
const button = (cx: number, cy: number) => circle(cx, cy, 9.75, `fill="none" stroke="${LINE}" stroke-width="1.5"`);

const SHAPES = {
  'ipad-home': [
    rect(241, 12, 17, 4, 2, LINE), rect(15.5, 16.5, 259, 366, 22, BODY, LINE), rect(32.5, 49.5, 225, 300, 1, SCREEN, SCREEN_LINE),
    circle(144.5, 32.5, 2.5, `fill="${LINE}"`), circle(145, 367, 8, `fill="none" stroke="${LINE}" stroke-width="2"`),
  ],
  'ipad-no-home': [
    rect(220, 12, 18, 4, 2, LINE), rect(277.5, 53, 4, 26, 2, LINE), rect(277.5, 86, 4, 26, 2, LINE),
    rect(13, 16.5, 264, 366, 27, BODY, LINE), rect(28, 31.5, 234, 336, 18, SCREEN, SCREEN_LINE),
  ],
  'iphone-home': [
    rect(234, 114, 3, 34, 1.5, LINE), rect(53, 69, 3, 15, 1.5, LINE), rect(53, 109, 3, 24, 1.5, LINE), rect(53, 141, 3, 24, 1.5, LINE),
    rect(56.5, 16.5, 177, 366, 26, BODY, LINE), rect(68, 62, 154, 275, 1, SCREEN, SCREEN_LINE), rect(125, 37, 40, 4, 2, LINE),
    circle(111.5, 38.5, 3.5, `fill="${LINE}"`), circle(145, 359.5, 12.5, `fill="none" stroke="${LINE}" stroke-width="2"`),
  ],
  'iphone-no-home': [
    rect(235.5, 113, 3, 30, 1.5, LINE), rect(51.5, 93, 3, 13, 1.5, LINE), rect(51.5, 134, 3, 24, 1.5, LINE), rect(51.5, 169, 3, 24, 1.5, LINE),
    rect(55, 16.5, 180, 366, 30, BODY, LINE), `<path transform="translate(64.5 26)" d="${NOTCH}" fill="${SCREEN}" stroke="${SCREEN_LINE}"/>`,
  ],
  // The Galaxy S5 in the same line style (the installer draws none for it): 72.5 × 142 mm, a 16:9
  // screen, the earpiece with the front camera and sensors beside it, the wide Home key below,
  // volume on the left, power on the right.
  'galaxy-s5': [
    rect(48, 100, 3, 44, 1.5, LINE), rect(239, 116, 3, 30, 1.5, LINE),
    rect(51.5, 16.5, 187, 366, 28, BODY, LINE), rect(63.5, 54.5, 163, 290, 2, SCREEN, SCREEN_LINE),
    rect(123, 33, 44, 4, 2, LINE), circle(104, 35, 3, `fill="${LINE}"`), circle(181, 35, 2, `fill="${LINE}"`), circle(189, 35, 2, `fill="${LINE}"`),
    `<rect x="117" y="353" width="56" height="16" rx="8" fill="none" stroke="${LINE}" stroke-width="2"/>`,
  ],
  // The installer's "Device · Apple TV (box and Siri Remote)": a box with no screen, its front seam
  // and status light, beside the remote with its touch surface and buttons.
  'apple-tv': [
    box(12.5, 159, 185, 158.5, 15.5, 7.5, BODY, LINE), rect(13, 251.5, 184, 1, 0, SEAM), circle(174, 284.5, 2, `fill="${LINE}"`),
    rect(212.5, 82.5, 71, 235, 9.5, BODY, LINE), `<path d="M213 169.5H283" stroke="${SEAM}"/>`,
    button(230, 192), button(266, 192), button(230, 224), button(230, 256),
    `<rect x="256.25" y="214.25" width="19.5" height="51.5" rx="9.75" fill="none" stroke="${LINE}" stroke-width="1.5"/>`,
  ],
} as const;

// The installer's Fire TV Stick (device.rs fire_tv_parts, its 290×422 frame): the cable into the
// stick's port, the stick, and the remote with its rings; scaled into 290×400.
const RING = (x: number, y: number, d: number) => circle(x + d / 2, y + d / 2, d / 2 - 0.75, `fill="none" stroke="${LINE}" stroke-width="1.5"`);
const FIRE_TV = `<g transform="translate(7.6 0) scale(${400 / 422})">`
  + `<svg x="0" y="0" width="290" height="422" viewBox="0 0 290 422">${fireCable.replace(/^<svg[^>]*>|<\/svg>\s*$/g, '').replace(/fill="#ffffff"/g, `fill="${LINE}"`)}</svg>`
  + rect(18.5, 188, 17, 24, 2, BODY, LINE) + rect(34.5, 175, 143, 50, 12, BODY, LINE)
  + rect(173.5, 194, 2, 12, 1, LINE) + rect(177.5, 194, 8, 12, 2, LINE)
  + rect(208.5, 82, 64, 236, 32, BODY, LINE)
  + [[232.5, 102, 16], [217.5, 132, 46], [230.5, 145, 20]].map(([x, y, d]) => RING(x, y, d)).join('')
  + [202, 228].flatMap((y) => [216.5, 233.5, 250.5].map((x) => RING(x, y, 14))).join('')
  + '</g>';

/** The drawing's inner shapes, for an <svg viewBox="0 0 290 400">; none for a device without a drawing. */
export function frameShapes(device: Device): string {
  const frame = frameOfDevice(device);
  if (!frame) return '';
  if (frame === 'fire-tv') return FIRE_TV;
  // An Apple TV has no screen to carry the pear.
  if (frame === 'apple-tv') return SHAPES[frame].join('');
  return SHAPES[frame].join('')
    + `<svg x="131" y="178.5" width="28" height="42" viewBox="0 0 20 30">${PEAR}</svg>`;
}

/** The Galaxy S5 with the keys for download mode lit, as the installer lights the test points: Volume
 *  Down (the volume key's lower half), Home and Power, with their names beside them. */
export function galaxyKeysSvg(): string {
  const KEY = '#7aa2f7', LABEL = 'font-family="JetBrains Mono, monospace" font-size="11" fill="#7aa2f7"';
  const lit = [
    rect(48, 122, 3, 22, 1.5, KEY), rect(239, 116, 3, 30, 1.5, KEY),
    `<rect x="117" y="353" width="56" height="16" rx="8" fill="none" stroke="${KEY}" stroke-width="2"/>`,
    `<text x="42" y="137" text-anchor="end" ${LABEL}>VOL−</text>`, `<text x="248" y="135" ${LABEL}>POWER</text>`,
    `<text x="145" y="393" text-anchor="middle" ${LABEL}>HOME</text>`,
  ].join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-40 0 370 400" width="370" height="400">${SHAPES['galaxy-s5'].join('')}${lit}</svg>`;
}

/** The whole drawing as a standalone SVG document. */
export function frameSvg(device: Device): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 290 400" width="290" height="400">${frameShapes(device)}</svg>`;
}
