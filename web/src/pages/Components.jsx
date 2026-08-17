import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { useApi } from "../useApi.js";
import PageHeader from "../components/PageHeader.jsx";
import LoadingState from "../components/LoadingState.jsx";
import ErrorState from "../components/ErrorState.jsx";
import EmptyState from "../components/EmptyState.jsx";
import Badge, { criticalityTone } from "../components/Badge.jsx";

export default function Components() {
  const { status, data, error, retry } = useApi(api.components, []);
  const [filter, setFilter] = useState("");

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.filter((c) => c.name.toLowerCase().includes(filter.toLowerCase()));
  }, [data, filter]);

  return (
    <div>
      <PageHeader
        title="Components"
        subtitle="Every part, subassembly and module in the supply chain graph. Pick one to simulate a recall and trace its blast radius."
      />

      {status === "loading" && <LoadingState label="Loading components…" />}
      {status === "error" && <ErrorState error={error} onRetry={retry} />}

      {status === "success" && (
        <>
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter parts…"
            className="mb-5 w-full max-w-xs rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:border-accent-500 focus:outline-none"
          />

          {filtered.length === 0 ? (
            <EmptyState title="No components match" message="Try a different search term." />
          ) : (
            <div className="overflow-hidden rounded-xl border border-ink-700">
              <table className="min-w-full divide-y divide-ink-800 text-sm">
                <thead className="bg-ink-900/60 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Name</th>
                    <th className="px-4 py-3 font-medium">Category</th>
                    <th className="px-4 py-3 font-medium">Criticality</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-800">
                  {filtered.map((c) => (
                    <tr key={c.id} className="hover:bg-ink-900/40">
                      <td className="px-4 py-3 font-medium text-slate-200">{c.name}</td>
                      <td className="px-4 py-3 text-slate-400">{c.category}</td>
                      <td className="px-4 py-3">
                        <Badge tone={criticalityTone(c.criticality)}>{c.criticality ?? "n/a"}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link to={`/recall/${c.id}`} className="text-sm font-medium text-accent-400 hover:text-accent-300">
                          Simulate recall →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
