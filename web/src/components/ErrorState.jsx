const COPY = {
  database: {
    title: "The database is unreachable",
    detail:
      "TraceGraph couldn't reach CognoDB. It may be paused, waking up from idle, or the connection details are misconfigured. This usually resolves within a few seconds on the free tier — try again shortly.",
  },
  network: {
    title: "Can't reach the TraceGraph API",
    detail: "The API server didn't respond. Check that it's running and that VITE_API_URL points at it.",
  },
  not_found: {
    title: "Not found",
    detail: "That item doesn't exist, or may have been removed from the dataset.",
  },
  server: {
    title: "Something went wrong",
    detail: "The server hit an unexpected error handling that request.",
  },
};

export default function ErrorState({ error, onRetry }) {
  const copy = COPY[error?.kind] ?? COPY.server;

  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-risk-500/30 bg-risk-500/5 py-20 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-risk-500/15 text-risk-500">
        <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
          <path
            fillRule="evenodd"
            d="M8.257 3.099c.765-1.36 2.72-1.36 3.486 0l6.516 11.598c.75 1.334-.213 2.98-1.742 2.98H3.483c-1.53 0-2.492-1.646-1.743-2.98L8.257 3.1zM11 13a1 1 0 10-2 0 1 1 0 002 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
            clipRule="evenodd"
          />
        </svg>
      </div>
      <p className="text-base font-medium text-slate-100">{copy.title}</p>
      <p className="max-w-md text-sm text-slate-400">{error?.message || copy.detail}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-2 rounded-lg bg-ink-800 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-ink-700"
        >
          Try again
        </button>
      )}
    </div>
  );
}
