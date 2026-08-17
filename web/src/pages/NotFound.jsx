import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
      <p className="text-2xl font-semibold text-slate-100">Page not found</p>
      <p className="text-sm text-slate-400">The page you're looking for doesn't exist.</p>
      <Link to="/" className="mt-2 rounded-lg bg-ink-800 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-ink-700">
        Back to dashboard
      </Link>
    </div>
  );
}
