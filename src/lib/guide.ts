// The install guide every device page and every family page shows: the answer first, the steps,
// the questions people ask. Search engines and AI answers quote text, so every state is written
// out, and the same words go into the pages' structured data and llms.txt.
import { GLANCE, FAMILIES, type Device, type Family, type State } from './catalog';

export const OMARCHY = 'curl -fsSL https://github.com/OrchardLinux/omarchy-a/releases/latest/download/install.sh | sh';
export const SITE = 'https://orchardlinux.org';

export const systemOf = (family: Family) => family === 'iPad' ? 'iPadOS' : family === 'Apple TV' ? 'tvOS' : 'iOS';

// A family's page: /linux-on-ipad, /linux-on-iphone, /linux-on-ipod-touch, /linux-on-apple-tv.
export const familySlug = (family: Family) => `linux-on-${family.toLowerCase().replace(/ /g, '-')}`;
export const familyOfSlug = (slug: string) => FAMILIES.find((f) => familySlug(f) === slug);

export const list = (items: string[]) => items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items.at(-1)}` : items[0] ?? '';

const glanceBy = (d: Device, state: State) => GLANCE.filter((g) => d.glance[g.key] === state)
  .map((g) => ['GPU', 'Wi-Fi', 'Bluetooth'].includes(g.label) ? g.label : g.label.toLowerCase());

/** One sentence: does Linux install on it. */
export function answer(d: Device): string {
  // Beside the maker's own system on Apple's devices; another maker's install is its own (its bring-up notes).
  const beside = d.family === 'Other' ? '' : `, next to ${systemOf(d.family)}`;
  return d.installState === 'working' ? `Linux installs on the ${d.name} with Orchard${beside}.`
    : d.installState === 'untested' ? `Linux should install on the ${d.name} with Orchard${beside}.`
    // Not installable yet: say what is there, never what is missing.
    : d.supportLevel === 2 ? `Linux runs on the ${d.name} with Orchard.`
    : d.inBuild ? `Orchard builds Linux for the ${d.name}.`
    : `Orchard has the ${d.name}'s identity and boot data.`;
}

/** What works, as text: "Works: GPU, touch and Wi-Fi. Should work: sound." */
export function summary(d: Device): string {
  const works = glanceBy(d, 'working'), should = glanceBy(d, 'untested'), not = glanceBy(d, 'missing');
  return [
    works.length ? `Works: ${list(works)}.` : '',
    should.length ? `Should work: ${list(should)}.` : '',
    not.length && (works.length || should.length) ? `Not yet: ${list(not)}.` : '',
  ].filter(Boolean).join(' ');
}

/** The steps, for one model ("the iPad mini 4") or a family ("your iPad"). */
export function steps(what: string, os: string): [string, string][] {
  return [
    ['Back up', `Back up ${what} first, as before any system install.`],
    ['Get Orchard', 'On a Linux or Mac computer, open a terminal and paste this line. It installs the Orchard app with Omarchy A chosen and opens it.'],
    ['Connect', `Connect ${what} with a USB cable. Orchard walks you through DFU mode, step by step.`],
    ['Make room', `Split the storage between ${os} and Omarchy A. ${os} stays as it is, in less space.`],
    ['Install', 'Choose a name and a password. Omarchy A starts when it is done.'],
    ['Start it again', `Later, connect ${what} and open Orchard: it starts Omarchy A.`],
  ];
}

/** The questions after the steps; the first one is the page's own question. */
export function faq(first: [string, string], what: string, os: string): [string, string][] {
  return [
    first,
    [`Does installing Linux erase ${os}?`, `No. Orchard makes room by shrinking ${os}, and installs Linux in the space after it. ${os} keeps working.`],
    ['What do I need?', `A Linux or Mac computer, a USB cable and a backup of ${what}.`],
    ['Which Linux does it install?', 'Omarchy A, the Omarchy desktop reworked for touch, or Minimal Alpine, a base to build on.'],
  ];
}

/** The structured data of a guide page: a HowTo (when it installs) and a FAQPage. */
export function structured(url: string, name: string, guide: [string, string][] | null, questions: [string, string][]) {
  return [
    ...(guide ? [{ '@context': 'https://schema.org', '@type': 'HowTo', name, url,
      supply: [{ '@type': 'HowToSupply', name: 'A USB cable' }], tool: [{ '@type': 'HowToTool', name: 'A Linux or Mac computer' }],
      step: guide.map(([n, text], i) => ({ '@type': 'HowToStep', position: i + 1, name: n, text: i === 1 ? `${text} ${OMARCHY}` : text })) }] : []),
    { '@context': 'https://schema.org', '@type': 'FAQPage', url,
      mainEntity: questions.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ];
}
