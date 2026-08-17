import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { useApi } from "../useApi.js";
import PageHeader from "../components/PageHeader.jsx";
import LoadingState from "../components/LoadingState.jsx";
import ErrorState from "../components/ErrorState.jsx";
import EmptyState from "../components/EmptyState.jsx";
import Badge from "../components/Badge.jsx";

const TIER_TONE = { tier1: "accent", tier2: "medium", tier3: "neutral" };

export default function Suppliers() {
  const { status, data, error, retry } = useApi(api.suppliers, []);
  const [filter, setFilter] = useState("");

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.filter((s) => s.name.toLowerCase().includes(filter.toLowerCase()) || s.country.toLowerCase().includes(filter.toLowerCase()));
  }, [data, filter]);

  return (
    <div>
      <PageHeader title="Suppliers" subtitle="Every supplier feeding parts into the bill of materials, and how many distinct parts they supply." />

      {status === "loading" && <LoadingState label="Loading suppliers…" />}
      {status === "error" && <ErrorState error={error} onRetry={retry} />}

      {status === "success" && (
        <>
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter by name or country…"
            className="mb-5 w-full max-w-xs rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:border-accent-500 focus:outline-none"
          />

          {filtered.length === 0 ? (
            <EmptyState title="No suppliers match" message="Try a different search term." />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((s) => (
                <Link
                  key={s.id}
                  to={`/suppliers/${s.id}`}
                  className="group rounded-xl border border-ink-700 bg-ink-900/60 p-4 transition hover:border-accent-500/50 hover:bg-ink-900"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium text-slate-100 group-hover:text-accent-300">{s.name}</p>
                    <Badge tone={TIER_TONE[s.tier] ?? "neutral"}>{s.tier}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{s.country}</p>
                  <p className="mt-3 text-sm text-slate-400">
                    {s.componentCount} part{s.componentCount === 1 ? "" : "s"} supplied
                  </p>
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
