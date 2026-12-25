// Device search. A row carries its names (data-name, "|"-separated) and its data words (data-tags:
// family, chip, chip code, board, model identifiers, Apple model numbers, variant). The typed text matches when it is a
// phrase in a name ("ipad 5", "iphone xr"), or when every typed word starts one of the data words
// ("a12", "n841", "ipad7,5", "a1954", "ipad a12", "iphone cellular").
const normal = (typed: string) => typed.toLowerCase().trim().replace(/\s+/g, ' ');
const byName = (row: HTMLElement, query: string) =>
  (row.dataset.name ?? '').split('|').some((name) => name.startsWith(query) || name.includes(' ' + query));
const byTags = (row: HTMLElement, query: string) => {
  const tags = (row.dataset.tags ?? '').split(' ');
  return query.split(' ').every((word) => tags.some((tag) => tag.startsWith(word)));
};

export function matches(row: HTMLElement, typed: string): boolean {
  const query = normal(typed);
  return !query || byName(row, query) || byTags(row, query);
}

/** The rows a search shows, best first: devices whose name has the typed text ("s5", "mini 4") ahead
 *  of those that match only by their data words (the A5 chips' codes, s5l89…, start with "s5" too),
 *  each group in the list's own order. No text: every row, in order. */
export function ranked(rows: HTMLElement[], typed: string): HTMLElement[] {
  const query = normal(typed);
  if (!query) return rows;
  const named = rows.filter((row) => byName(row, query));
  return [...named, ...rows.filter((row) => !named.includes(row) && byTags(row, query))];
}
