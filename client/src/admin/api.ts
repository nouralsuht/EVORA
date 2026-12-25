export async function adminRequest<T>(
  path: string,
  options: { token?: string; signal?: AbortSignal; method?: "POST" | "PATCH" | "DELETE"; body?: object } = {},
): Promise<T> {
  const { token, signal, method, body } = options;
  const headers = new Headers({ Accept: "application/json" });
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (body && !(body instanceof FormData)) headers.set("Content-Type", "application/json");

  const response = await fetch(`/api/admin/${path}`, {
    method, signal, headers, body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = await response.json().catch(() => undefined);
  if (!response.ok) {
    const message = data?.message ?? data?.error;
    throw new Error(typeof message === "string" ? message : "The request could not be completed.");
  }
  return data as T;
}

export function pagePath(path: string, filters: Record<string, string | number>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== "") params.set(key, String(value));
  }
  return `${path}?${params}`;
}

export type Page<T> = {
  data: T[];
  current_page: number;
  last_page: number;
  from: number | null;
  to: number | null;
  total: number;
};

export function pageSummary(page: Page<unknown>) {
  return `Showing ${page.from}–${page.to} of ${page.total} · Page ${page.current_page} of ${page.last_page}`;
}
