export async function adminRequest(path, options = {}) {
  const { token, signal, method, body } = options;
  const headers = new Headers({ Accept: "application/json" });
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (body && !(body instanceof FormData)) headers.set("Content-Type", "application/json");
  const response = await fetch(`/api/admin/${path}`, {
    method,
    signal,
    headers,
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = await response.json().catch(() => undefined);
  if (!response.ok) {
    const message = data?.message ?? data?.error;
    throw new Error(typeof message === "string" ? message : "The request could not be completed.");
  }
  return data;
}
export function pagePath(path, filters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== "") params.set(key, String(value));
  }
  return `${path}?${params}`;
}
export function pageSummary(page) {
  return `Showing ${page.from}–${page.to} of ${page.total} · Page ${page.current_page} of ${page.last_page}`;
}
