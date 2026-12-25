import type { CSSProperties } from "react";
import type { Page } from "./api";

export function cssVariable(name: string, value: number | string) {
  return { [name]: value } as CSSProperties;
}

export const numberFormat = new Intl.NumberFormat();
export const ratings = [1, 2, 3, 4, 5];
export const stars = (count: number) => "★".repeat(count) + "☆".repeat(5 - count);

export function Pagination({ page, busy, label, onChange }: {
  page: Page<unknown> | undefined;
  busy: boolean;
  label: string;
  onChange: (page: number) => void;
}) {
  if (!page || page.last_page <= 1) return null;
  return (
    <nav className="admin-pagination" aria-label={label}>
      {page.current_page > 1 && <button type="button" disabled={busy} onClick={() => onChange(page.current_page - 1)}>Previous</button>}
      {page.current_page < page.last_page && <button type="button" disabled={busy} onClick={() => onChange(page.current_page + 1)}>Next</button>}
    </nav>
  );
}
