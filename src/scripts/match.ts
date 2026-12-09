// Device search. A row carries its names (data-name, "|"-separated) and its data words (data-tags:
// family, chip, chip code, board, model identifiers, Apple model numbers, variant). The typed text matches when it is a
// phrase in a name ("ipad 5", "iphone xr"), or when every typed word starts one of the data words
// ("a12", "n841", "ipad7,5", "a1954", "ipad a12", "iphone cellular").
export function matches(row: HTMLElement, typed: string): boolean {
  const query = typed.toLowerCase().trim().replace(/\s+/g, ' ');
  if (!query) return true;
  const names = (row.dataset.name ?? '').split('|');
  if (names.some((name) => name.startsWith(query) || name.includes(' ' + query))) return true;
  const tags = (row.dataset.tags ?? '').split(' ');
  return query.split(' ').every((word) => tags.some((tag) => tag.startsWith(word)));
}
