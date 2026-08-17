const TONES = {
  high: "bg-risk-500/15 text-risk-500 ring-risk-500/30",
  medium: "bg-amber-500/15 text-amber-400 ring-amber-500/30",
  low: "bg-emerald-500/15 text-emerald-400 ring-emerald-500/30",
  neutral: "bg-ink-700/60 text-slate-300 ring-ink-600",
  accent: "bg-accent-500/15 text-accent-400 ring-accent-500/30",
};

export default function Badge({ tone = "neutral", children }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${TONES[tone] ?? TONES.neutral}`}>
      {children}
    </span>
  );
}

export function criticalityTone(criticality) {
  if (criticality === "high") return "high";
  if (criticality === "medium") return "medium";
  return "low";
}
