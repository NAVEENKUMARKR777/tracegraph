const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

export class ApiError extends Error {
  constructor(message, kind) {
    super(message);
    this.kind = kind; // "network" | "database" | "not_found" | "server"
  }
}

async function request(path) {
  let response;
  try {
    response = await fetch(`${API_URL}/api${path}`);
  } catch {
    throw new ApiError("Could not reach the TraceGraph API server.", "network");
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    if (response.status === 503) throw new ApiError(body.message ?? "Database unreachable.", "database");
    if (response.status === 404) throw new ApiError(body.message ?? "Not found.", "not_found");
    throw new ApiError(body.message ?? `Request failed (${response.status}).`, "server");
  }

  return response.json();
}

export const api = {
  health: () => request("/health"),
  stats: () => request("/stats"),
  search: (q) => request(`/search?q=${encodeURIComponent(q)}`),
  soleSourceRisk: () => request("/risk/sole-source"),

  products: () => request("/products"),
  product: (id) => request(`/products/${encodeURIComponent(id)}`),
  productBom: (id) => request(`/products/${encodeURIComponent(id)}/bom`),
  productConnection: (id1, id2) => request(`/products/${encodeURIComponent(id1)}/connection/${encodeURIComponent(id2)}`),

  components: () => request("/components"),
  component: (id) => request(`/components/${encodeURIComponent(id)}`),
  recallImpact: (id) => request(`/components/${encodeURIComponent(id)}/recall-impact`),

  suppliers: () => request("/suppliers"),
  supplier: (id) => request(`/suppliers/${encodeURIComponent(id)}`),
};
