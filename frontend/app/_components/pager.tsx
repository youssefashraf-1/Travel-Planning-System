/** Previous/next paging for lists the API returns ten at a time. */
export function Pager({ page, totalPages, go }: { page: number; totalPages: number; go: (page: number) => void }) {
  if (totalPages <= 1) return null;
  return <nav className="pager" aria-label="Pages">
    <button type="button" onClick={() => go(page - 1)} disabled={page <= 1}>Previous</button>
    <span>Page {page} of {totalPages}</span>
    <button type="button" onClick={() => go(page + 1)} disabled={page >= totalPages}>Next</button>
  </nav>;
}
