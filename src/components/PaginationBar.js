'use client';

export const ADMIN_PAGE_SIZE = 10;

export function paginateList(list, page, pageSize = ADMIN_PAGE_SIZE) {
  const arr = Array.isArray(list) ? list : [];
  const totalPages = Math.max(1, Math.ceil(arr.length / pageSize));
  const safePage = Math.min(Math.max(1, page || 1), totalPages);
  const start = (safePage - 1) * pageSize;
  return {
    items: arr.slice(start, start + pageSize),
    safePage,
    totalPages,
    totalCount: arr.length,
    startNum: arr.length === 0 ? 0 : start + 1,
    endNum: Math.min(start + pageSize, arr.length)
  };
}

export default function PaginationBar({ safePage, totalPages, totalCount, startNum, endNum, onPageChange, pageSize = ADMIN_PAGE_SIZE }) {
  if (totalCount <= pageSize) return null;
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, flexWrap: 'wrap', gap: 10 }}>
      <span className="muted" style={{ fontSize: '0.82rem' }}>
        Showing {startNum}–{endNum} of {totalCount}
      </span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button type="button" className="btn btn-secondary btn-sm" disabled={safePage <= 1} onClick={() => onPageChange(Math.max(1, safePage - 1))}>
          ← Prev
        </button>
        <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>
          Page {safePage} of {totalPages}
        </span>
        <button type="button" className="btn btn-secondary btn-sm" disabled={safePage >= totalPages} onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}>
          Next →
        </button>
      </div>
    </div>
  );
}
