import axios from "axios";

// Keep response parsing in the API client so JSON errors, photos and 204 responses
// have the same contract for React Query and the admin interface.
const http = axios.create({
  adapter: "fetch",
  responseType: "arraybuffer",
  validateStatus: () => true,
  transformRequest: [(data) => data],
  transformResponse: [(data) => data],
});

export async function apiRequest(input, options = {}) {
  const request = input instanceof Request ? input : null;
  const { method = request?.method ?? "GET", headers, signal = request?.signal, body,
    credentials = request?.credentials ?? "same-origin", ...fetchOptions } = options;
  const data = body ?? (request?.body ? await request.arrayBuffer() : undefined);
  const requestHeaders = new Headers(headers ?? request?.headers);
  if (data instanceof FormData) requestHeaders.delete("Content-Type");
  try {
    const result = await http.request({
      url: request?.url ?? String(input),
      method,
      data,
      headers: Object.fromEntries(requestHeaders),
      signal,
      withCredentials: credentials,
      fetchOptions,
    });
    const empty = method === "HEAD" || [204, 205, 304].includes(result.status);
    const response = new Response(empty ? null : result.data, {
      status: result.status,
      statusText: result.statusText,
      headers: result.headers.toJSON(),
    });
    Object.defineProperty(response, "url", { value: result.request?.url ?? result.config.url });
    return response;
  } catch (error) {
    if (axios.isCancel(error) && signal?.aborted) throw signal.reason;
    throw error;
  }
}

export async function adminRequest(path, options = {}) {
  const { token, signal, method, body } = options;
  const headers = new Headers({ Accept: "application/json" });
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (body && !(body instanceof FormData)) headers.set("Content-Type", "application/json");
  const response = await apiRequest(`/api/admin/${path}`, {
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
