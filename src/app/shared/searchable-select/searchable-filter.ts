export interface FilterableOption {
  label: string;
  sublabel?: string;
}

// Case-insensitive, whitespace-separated terms; every term must appear somewhere in
// label + sublabel (so "sg 04" finds "MC-04 · Spot gun — SG"). Empty query → all options.
export function filterOptions<T extends FilterableOption>(options: T[], query: string, limit = 50): T[] {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const source = terms.length
    ? options.filter((o) => {
        const text = `${o.label} ${o.sublabel ?? ''}`.toLowerCase();
        return terms.every((t) => text.includes(t));
      })
    : options;
  return source.slice(0, limit);
}

// Arrow-key highlight: wraps around both ends; -1 when the list is empty.
export function moveActive(index: number, delta: number, length: number): number {
  if (length <= 0) return -1;
  if (index < 0) return delta > 0 ? 0 : length - 1;
  return (((index + delta) % length) + length) % length;
}
