import { Link, useParams } from "react-router-dom";
import { api } from "../api.js";
import { useApi } from "../useApi.js";
import PageHeader from "../components/PageHeader.jsx";
import StatCard from "../components/StatCard.jsx";
import LoadingState from "../components/LoadingState.jsx";
import ErrorState from "../components/ErrorState.jsx";
import EmptyState from "../components/EmptyState.jsx";
import Badge, { criticalityTone } from "../components/Badge.jsx";

export default function SupplierDetail() {
  const { id } = useParams();
  const { status, data, error, retry } = useApi(() => api.supplier(id), [id]);

  if (status === "loading") return <LoadingState label="Loading supplier…" />;
  if (status === "error") return <ErrorState error={error} onRetry={retry} />;

  const { supplier, suppliedComponents, exposedProducts } = data;

  return (
    <div>
      <PageHeader
        eyebrow={`${supplier.country} · ${supplier.tier}`}
        title={supplier.name}
        subtitle="Two graph hops out from this supplier: the parts they make, and every finished product that transitively depends on those parts."
        actions={
          <Link to="/suppliers" className="rounded-lg bg-ink-800 px-3 py-1.5 text-sm font-medium text-slate-300 hover:bg-ink-700">
            ← All suppliers
          </Link>
        }
      />

      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-2">
        <StatCard label="Parts supplied" value={suppliedComponents.length} />
        <StatCard label="Products exposed" value={exposedProducts.length} hint="via the full BOM tree, not just direct use" />
      </div>

      <h2 className="mb-3 text-lg font-semibold text-slate-100">Parts supplied</h2>
      {suppliedComponents.length === 0 ? (
        <EmptyState title="No parts on file" />
      ) : (
        <div className="mb-8 overflow-hidden rounded-xl border border-ink-700">
          <table className="min-w-full divide-y divide-ink-800 text-sm">
            <thead className="bg-ink-900/60 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Part</th>
                <th className="px-4 py-3 font-medium">Criticality</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-800">
              {suppliedComponents.map((c) => (
                <tr key={c.id} className="hover:bg-ink-900/40">
                  <td className="px-4 py-3 font-medium text-slate-200">{c.name}</td>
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

      <h2 className="mb-3 text-lg font-semibold text-slate-100">Products exposed</h2>
      {exposedProducts.length === 0 ? (
        <EmptyState title="No downstream products" message="None of this supplier's parts are currently used in a finished product." />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {exposedProducts.map((p) => (
            <Link key={p.id} to={`/products/${p.id}`} className="rounded-xl border border-ink-700 bg-ink-900/60 p-4 hover:border-accent-500/50 hover:bg-ink-900">
              <p className="font-medium text-slate-100">{p.name}</p>
              <p className="mt-1 text-xs text-slate-500">{p.category}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
