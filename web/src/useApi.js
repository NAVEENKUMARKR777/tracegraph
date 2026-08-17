import { useEffect, useState, useCallback } from "react";

/**
 * Runs an API call on mount (and whenever `deps` changes) and tracks loading / error / data
 * state. Every page uses this so loading, empty and error states are handled consistently
 * instead of each page re-implementing its own fetch lifecycle.
 */
export function useApi(fn, deps = []) {
  const [state, setState] = useState({ status: "loading", data: null, error: null });

  const run = useCallback(() => {
    let cancelled = false;
    setState({ status: "loading", data: null, error: null });

    fn()
      .then((data) => {
        if (!cancelled) setState({ status: "success", data, error: null });
      })
      .catch((error) => {
        if (!cancelled) setState({ status: "error", data: null, error });
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => run(), [run]);

  return { ...state, retry: run };
}
