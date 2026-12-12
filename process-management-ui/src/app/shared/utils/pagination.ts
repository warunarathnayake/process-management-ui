/**
 * Page numbers to show in a table pager: the first and last page, a sliding
 * window of `windowSize` pages around the current page, and `null` where
 * pages are hidden (rendered as an ellipsis).
 *
 *   pageWindow(1, 4)   → [1, 2, 3, 4]
 *   pageWindow(5, 20)  → [1, null, 4, 5, 6, null, 20]
 *   pageWindow(1, 20)  → [1, 2, 3, 4, null, 20]
 *
 * A gap of exactly one page shows that page instead of an ellipsis, since
 * the ellipsis would take the same space.
 */
export function pageWindow(current: number, total: number, windowSize = 3): (number | null)[] {
  if (total <= 0) return [];
  if (total <= windowSize + 2) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  // Window over the inner pages (2 … total-1), kept around the current page.
  const start = Math.max(2, Math.min(current - Math.floor(windowSize / 2), total - windowSize));
  const end = start + windowSize - 1;

  const pages: (number | null)[] = [1];
  if (start > 2) pages.push(start === 3 ? 2 : null);
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push(end === total - 2 ? total - 1 : null);
  pages.push(total);
  return pages;
}
