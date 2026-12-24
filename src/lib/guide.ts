// The install guide every device page and every family page shows: the answer first, the steps,
// the questions people ask. Search engines and AI answers quote text, so every state is written
// out, and the same words go into the pages' structured data and llms.txt.
import { GLANCE, FAMILIES, type Device, type Family, type State, type System } from './catalog';

// The Orchard app: it lists the systems to install, Omarchy A first, so one line serves them all.
export const ORCHARD = 'curl -fsSL https://github.com/OrchardLinux/tools/releases/latest/download/install.sh | sh';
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
  // Everything an install needs is in place, tested on this model or not: it installs.
  return d.installState === 'working' || d.installState === 'untested' ? `Linux installs on the ${d.name} with Orchard${beside}.`
    // Not installable yet: say what is there, never what is missing.
    : d.supportLevel === 2 ? `Linux runs on the ${d.name} with Orchard.`
    : d.inBuild ? `Orchard builds Linux for the ${d.name}.`
    : `Orchard has the ${d.name}'s identity and boot data.`;
}

/** The answer to "Can I run Linux on it?": yes, where it installs. */
export function yes(d: Device): string {
  const beside = d.family === 'Other' ? '' : `, next to ${systemOf(d.family)}`;
  return d.installState === 'working' || d.installState === 'untested' ? `Yes, you can install Linux on the ${d.name} with Orchard${beside}.` : answer(d);
}

/** What works, as text: "Works: GPU, touch and Wi-Fi." Only what works: the feature list shows the rest. */
export function summary(d: Device): string {
  const works = glanceBy(d, 'working');
  return works.length ? `Works: ${list(works)}.` : '';
}

/** The steps, for one model ("the iPad mini 4") or a family ("your iPad"). */
export function steps(what: string, os: string): [string, string][] {
  return [
    ['Back up', `Back up ${what} first, as before any system install.`],
    ['Get Orchard', 'On a Linux or Mac computer, open a terminal and paste this line. It installs the Orchard app and opens it.'],
    ['Connect', `Connect ${what} with a USB cable. Orchard walks you through DFU mode, step by step.`],
    ['Make room', `Split the storage between ${os} and Linux. ${os} stays as it is, in less space.`],
    ['Install', 'Pick the system, then choose a name and a password. It starts when it is done.'],
    ['Start it again', `Later, connect ${what} and open Orchard: it starts the system.`],
  ];
}

// The systems the answer names apart, and the distributions it groups as "the familiar ones".
const OWN: Record<string, string> = {
  'omarchy-a': 'Omarchy A brings the full Omarchy desktop',
  alpine: 'Minimal Alpine is a small base to build your own system on',
};

/** The answer to "Which Linux systems can I install on …?": what is offered, what sets each apart, how
 *  to pick. `on` names the device or family; `some` run on only its 64-bit models. */
export function systemsAnswer(on: string, everywhere: System[], some: System[] = []): string {
  const all = [...everywhere, ...some];
  const offered = `Orchard offers ${list(everywhere.map((s) => s.name))} for ${on}`
    + (some.length ? `, and ${list(some.map((s) => s.name))} on the 64-bit models` : '') + '.';
  const own = all.filter((s) => OWN[s.id]).map((s) => OWN[s.id]);
  const familiar = all.filter((s) => !OWN[s.id]).map((s) => s.name);
  const parts = [
    ...own.slice(0, 1),
    ...(familiar.length ? [`${list(familiar)} ${familiar.length > 1 ? 'come' : 'comes'} with ${familiar.length > 1 ? 'their' : 'its'} usual package manager${familiar.length > 1 ? 's' : ''}`] : []),
    ...own.slice(1),
  ];
  const traits = parts.length ? ` ${parts.join('; ')}.` : '';
  return `${offered}${traits} Pick one in the Orchard app, and it installs and starts it.`;
}

/** The systems the Orchard app installs on a device: every one that has its architecture, in the app's order. */
export const systemsFor = (d: Device, systems: System[]) => systemsAnswer(`the ${d.name}`, systems.filter((s) => s.architectures.includes(d.arch)));

/** The install guide of a board another maker made, by how it starts; null where none is written yet.
 *  From the board's bring-up notes in orchard (docs/bring-up/<board>.md, Boot and Install). */
export function otherGuide(d: Device, first: [string, string], systems: string): { steps: [string, string][]; questions: [string, string][] } | null {
  if (!d.methods.includes('mediatek-preloader')) return null;
  const what = `the ${d.model}`;
  return {
    steps: [
      ['What goes', `The system takes ${what}'s whole storage: Fire OS makes way. Before it writes anything, Orchard saves Amazon's boot partitions and keys on your computer.`],
      ['Get Orchard', 'On a Linux or Mac computer, open a terminal and paste this line. It installs the Orchard app and opens it.'],
      ['Download mode', `Open ${what} and connect its CLK test point to GND with tweezers or a wire, as in the picture. Plug it into the computer while they touch: it comes up in the boot ROM's download mode.`],
      ['Start the installer', `Orchard finds ${what}, loads Amazon's own preloader into its memory and starts the install system from there, in about 15 seconds.`],
      ['Install', `Pick the system, then choose a name and a password. Orchard checks ${what}'s partitions and stops with nothing written if anything is off, then writes the system. If it stops partway, ${what} comes up in download mode at its next start, ready for another go.`],
      ['Watch TV', `Plug ${what} into the TV and its power. The system starts by itself, in 1080p over HDMI; pair a Bluetooth keyboard and mouse.`],
    ],
    questions: [
      first,
      ['Does it keep Fire OS?', `No. The system takes ${what}'s whole storage. Orchard keeps a copy of Amazon's boot partitions and keys on your computer.`],
      ['What do I need?', 'A Linux or Mac computer, a micro-USB cable, tweezers or a wire for the test point, a TV with HDMI, and a Bluetooth keyboard and mouse.'],
      [`Which Linux systems can I install on the ${d.name}?`, systems],
    ],
  };
}

/** The questions after the steps; the first one is the page's own question. */
export function faq(first: [string, string], what: string, os: string, systems: string): [string, string][] {
  return [
    first,
    [`Does installing Linux erase ${os}?`, `No. Orchard makes room by shrinking ${os}, and installs Linux in the space after it. ${os} keeps working.`],
    ['What do I need?', `A Linux or Mac computer, a USB cable and a backup of ${what}.`],
    [`Which Linux systems can I install on ${what}?`, systems],
  ];
}

/** The structured data of a guide page: a HowTo (when it installs) and a FAQPage. */
export function structured(url: string, name: string, guide: [string, string][] | null, questions: [string, string][]) {
  return [
    ...(guide ? [{ '@context': 'https://schema.org', '@type': 'HowTo', name, url,
      supply: [{ '@type': 'HowToSupply', name: 'A USB cable' }], tool: [{ '@type': 'HowToTool', name: 'A Linux or Mac computer' }],
      step: guide.map(([n, text], i) => ({ '@type': 'HowToStep', position: i + 1, name: n, text: i === 1 ? `${text} ${ORCHARD}` : text })) }] : []),
    { '@context': 'https://schema.org', '@type': 'FAQPage', url,
      mainEntity: questions.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ];
}
