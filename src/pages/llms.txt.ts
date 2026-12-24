// llms.txt (llmstxt.org): the site in plain text for AI assistants and their crawlers. The same
// generated sentences as the pages, with every device and what works on it.
import type { APIRoute } from 'astro';
import { catalog, bySupportThenChip, APPLE_FAMILIES } from '../lib/catalog';
import { answer, summary, familySlug, ORCHARD, SITE } from '../lib/guide';

export const GET: APIRoute = async () => {
  const { devices } = await catalog();
  const url = (path: string) => new URL(path, SITE).href;
  const families = APPLE_FAMILIES.filter((f) => devices.some((d) => d.family === f && d.installState !== 'missing'));
  const lines = [
    '# Orchard Linux',
    '',
    "> Orchard is the open platform that builds, boots and installs Linux on Apple's iPads and iPhones. The Orchard app installs a system next to iOS or iPadOS, over USB from a Linux or Mac computer, and starts it. Omarchy A is its touch desktop: the Omarchy desktop reworked for touch.",
    '',
    `Install: on a Linux or Mac computer, run \`${ORCHARD}\` in a terminal: it installs the Orchard app and opens it. Pick the system (Omarchy A or Minimal Alpine), connect the device with a USB cable and follow the app. It walks through DFU mode, makes room next to iOS or iPadOS and installs Omarchy A. iOS and iPadOS keep working.`,
    '',
    '## Guides',
    ...families.map((f) => `- [Linux on ${f}](${url('/' + familySlug(f))}): the install steps and every ${f} model with what works on it`),
    `- [Download](${url('/download')}): the install lines for Omarchy A, Minimal Alpine, the Orchard app and CLI, and Resize APFS`,
    `- [Devices](${url('/devices')}): every device Orchard knows and what works on each`,
    `- [Omarchy A](${url('/omarchy-a')}): the touch desktop`,
    `- [Tools](${url('/tools')}): the Orchard app and CLI, Resize APFS, Omaweb, Omactivity`,
    `- [News](${url('/news')}): what changed in each release`,
    '',
    '## Devices',
    ...[...devices].sort(bySupportThenChip).map((d) => `- [${d.name}](${url('/devices/' + d.slug)}): ${d.chip.name}. ${answer(d)}${summary(d) ? ' ' + summary(d) : ''}`),
    '',
    '## Source',
    '- [GitHub](https://github.com/OrchardLinux): orchard (builds and board data), tools (the Orchard app and CLI), omarchy-a, linux, m1n1',
    '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
