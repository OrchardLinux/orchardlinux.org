// The installer's device drawing (OrchardLinux/tools crates/app/src/device.rs): one line drawing per
// button layout, in its 290×400 frame, the screen lit, the Orchard pear faint on it. One source for
// the device pages and their share cards.
import { frameOf, type Device } from './catalog';
import pearSvg from '../../public/brand/pear-mono.svg?raw';

const BODY = '#1f2230', LINE = '#414868', SCREEN = '#22263a', SCREEN_LINE = 'rgba(122,162,247,0.25)';
// The notched screen of iPhones without a Home button, from the installer's notch-screen-fill.svg.
const NOTCH = 'M24 0h10.5q2 0 2 2v6q0 12 12 12h64q12 0 12-12v-6q0-2 2-2h10.5q24 0 24 24v299q0 24-24 24h-113q-24 0-24-24v-299q0-24 24-24z';
// The pear's shapes, coloured as the installer colours its screen glyphs: #c0caf5 at 40%.
const PEAR = pearSvg.replace(/^<svg[^>]*>|<\/svg>\s*$/g, '').replace(/fill="#ffffff"/g, 'fill="#c0caf5" fill-opacity="0.4"');

const rect = (x: number, y: number, w: number, h: number, r: number, fill: string, stroke?: string) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"${stroke ? ` stroke="${stroke}"` : ''}/>`;
const circle = (cx: number, cy: number, r: number, attrs: string) => `<circle cx="${cx}" cy="${cy}" r="${r}" ${attrs}/>`;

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
} as const;

/** The drawing's inner shapes, for an <svg viewBox="0 0 290 400">; none for a device without a drawing. */
export function frameShapes(device: Device): string {
  const frame = frameOf(device.products);
  if (!frame) return '';
  return SHAPES[frame].join('')
    + `<svg x="131" y="178.5" width="28" height="42" viewBox="0 0 20 30">${PEAR}</svg>`;
}

/** The whole drawing as a standalone SVG document. */
export function frameSvg(device: Device): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 290 400" width="290" height="400">${frameShapes(device)}</svg>`;
}
