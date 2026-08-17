import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { useApi } from "../useApi.js";
import PageHeader from "../components/PageHeader.jsx";
import LoadingState from "../components/LoadingState.jsx";
import ErrorState from "../components/ErrorState.jsx";
import EmptyState from "../components/EmptyState.jsx";
import Badge from "../components/Badge.jsx";

export default function Products() {
  const { status, data, error, retry } = useApi(api.products, []);
  const [filter, setFilter] = useState("");
  const [category, setCategory] = useState("All");

  const categories = useMemo(() => {
    if (!data) return ["All"];
    return ["All", ...new Set(data.map((p) => p.category))];
  }, [data]);

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.filter((p) => {
      const matchesText = p.name.toLowerCase().includes(filter.toLowerCase()) || p.sku.toLowerCase().includes(filter.toLowerCase());
      const matchesCategory = category === "All" || p.category === category;
      return matchesText && matchesCategory;
    });
  }, [data, filter, category]);

  return (
    <div>
      <PageHeader title="Products" subtitle="Every finished product Meridian sells, and the facility it's manufactured at." />

      {status === "loading" && <LoadingState label="Loading products…" />}
      {status === "error" && <ErrorState error={error} onRetry={retry} />}

      {status === "success" && (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter by name or SKU…"
              className="w-full max-w-xs rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:border-accent-500 focus:outline-none"
            />
            <div className="flex flex-wrap gap-1.5">
              {categories.map((c) => (
                <button
                  key={c}
                  onClick={() => setCategory(c)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    category === c ? "bg-accent-500/20 text-accent-300 ring-1 ring-inset ring-accent-500/40" : "bg-ink-900 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState title="No products match" message="Try a different search term or category." />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((p) => (
                <Link
                  key={p.id}
                  to={`/products/${p.id}`}
                  className="group rounded-xl border border-ink-700 bg-ink-900/60 p-4 transition hover:border-accent-500/50 hover:bg-ink-900"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium text-slate-100 group-hover:text-accent-300">{p.name}</p>
                    <Badge tone="accent">{p.category}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{p.sku}</p>
                  <div className="mt-3 flex items-center justify-between text-sm">
                    <span className="text-slate-400">{p.facility ?? "Unassigned facility"}</span>
                    <span className="font-medium text-slate-200">${p.retailPrice?.toFixed(2)}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
