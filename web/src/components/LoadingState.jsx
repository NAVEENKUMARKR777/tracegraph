export default function LoadingState({ label = "Loading…" }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-24 text-slate-400">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-ink-600 border-t-accent-500" />
      <p className="text-sm">{label}</p>
    </div>
  );
}
