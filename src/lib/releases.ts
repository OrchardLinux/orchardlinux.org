// News: the published releases of the projects, read from GitHub Releases at build time.
// Nothing is written by hand; a release's notes are its news.
const PROJECTS: { repo: string; name: string }[] = [
  { repo: 'OrchardLinux/omarchy-a', name: 'Omarchy A' },
  { repo: 'OrchardLinux/orchard', name: 'Orchard' },
  { repo: 'OrchardLinux/tools', name: 'App/CLI' },
];

export interface NewsItem {
  project: string;
  repo: string;
  version: string;
  date: Date;
  url: string;
  highlights: string[]; // the first points of the notes, as plain text
}

function plain(markdown: string): string {
  return markdown.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[`*_]/g, '').replace(/\s+/g, ' ').trim();
}

// The notes' points, in order: "- text" lines with their wrapped continuation lines.
export function highlights(body: string, count = 2): string[] {
  const points: string[] = [];
  let current: string | null = null;
  for (const line of body.split('\n')) {
    if (/^\s*[-*] /.test(line)) {
      if (current) points.push(current);
      current = line.replace(/^\s*[-*] /, '');
    } else if (current !== null && /^\s{2,}\S/.test(line)) {
      current += ' ' + line.trim();
    } else if (current !== null) {
      points.push(current);
      current = null;
    }
  }
  if (current) points.push(current);
  // Each point's first sentence: the news is a headline, the release notes hold the rest.
  return points.slice(0, count).map((point) => plain(point).split(/(?<=[.!?])\s+(?=[A-Z])/)[0]);
}

async function releasesOf(repo: string): Promise<any[]> {
  const headers: Record<string, string> = { Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  // Dev builds are releases too, dozens a day: page on until 30 real releases are in, or the list ends.
  const all: any[] = [];
  for (let page = 1; page <= 10; page++) {
    const response = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=100&page=${page}`, { headers });
    if (!response.ok) throw new Error(`${repo} releases: HTTP ${response.status}`);
    const batch: any[] = await response.json();
    all.push(...batch);
    if (batch.length < 100 || all.filter((r) => !r.prerelease && !r.draft).length >= 30) break;
  }
  return all;
}

let cached: Promise<NewsItem[]> | undefined;
export function news(): Promise<NewsItem[]> {
  cached ??= (async () => {
    const all = await Promise.all(PROJECTS.map(async ({ repo, name }) =>
      (await releasesOf(repo)).filter((r) => !r.prerelease && !r.draft && /^v?\d/.test(r.tag_name)).map((r) => ({
        project: name, repo,
        version: r.tag_name.replace(/^v/, ''),
        date: new Date(r.published_at),
        url: r.html_url,
        highlights: highlights(r.body ?? '', 3),
      }))));
    return all.flat().sort((a, b) => b.date.getTime() - a.date.getTime());
  })();
  return cached;
}

/** The releases one project made on one day, newest first: what the news groups under one heading. */
export interface NewsBlock { day: string; date: Date; project: string; releases: NewsItem[]; points: { h: string; v: string }[] }

export async function newsBlocks(): Promise<NewsBlock[]> {
  const blocks: NewsBlock[] = [];
  for (const item of await news()) {
    const day = item.date.toISOString().slice(0, 10);
    let block = blocks.find((b) => b.day === day && b.project === item.project);
    if (!block) blocks.push((block = { day, date: item.date, project: item.project, releases: [], points: [] }));
    block.releases.push(item);
    block.points.push(...item.highlights.map((h) => ({ h, v: item.version })));
  }
  return blocks;
}

/** A block's versions: "0.4.4", or "0.3.8 – 0.3.11" for several. */
export const versionRange = (rs: NewsItem[]) => (rs.length === 1 ? rs[0].version : `${rs[rs.length - 1].version} – ${rs[0].version}`);

export const shortDate = (date: Date) =>
  date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).toUpperCase();
