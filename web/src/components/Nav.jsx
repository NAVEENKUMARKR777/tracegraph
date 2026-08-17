import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { api } from "../api.js";

const TYPE_ROUTES = {
  Product: (id) => `/products/${id}`,
  Component: (id) => `/recall/${id}`,
  Supplier: (id) => `/suppliers/${id}`,
  Retailer: () => null,
};

const LINKS = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/products", label: "Products" },
  { to: "/components", label: "Components" },
  { to: "/suppliers", label: "Suppliers" },
];

export default function Nav() {
  const [term, setTerm] = useState("");
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!term.trim()) {
      setResults([]);
      return;
    }
    const handle = setTimeout(() => {
      api
        .search(term)
        .then(setResults)
        .catch(() => setResults([]));
    }, 200);
    return () => clearTimeout(handle);
  }, [term]);

  useEffect(() => {
    function onClickOutside(e) {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  function goTo(result) {
    const route = TYPE_ROUTES[result.type]?.(result.id);
    if (route) {
      navigate(route);
      setTerm("");
      setResults([]);
      setOpen(false);
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-ink-800 bg-ink-950/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2 text-slate-100">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-500/15 text-accent-400">
            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
              <circle cx="6" cy="6" r="2.4" fill="currentColor" />
              <circle cx="18" cy="6" r="2.4" fill="currentColor" />
              <circle cx="12" cy="18" r="2.4" fill="currentColor" />
              <path d="M8 7 L11 16 M16 7 L13 16 M8.4 6 L15.6 6" stroke="currentColor" strokeWidth="1.4" />
            </svg>
          </span>
          <span className="text-sm font-semibold tracking-tight">TraceGraph</span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  isActive ? "bg-ink-800 text-slate-100" : "text-slate-400 hover:text-slate-200"
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="relative ml-auto w-full max-w-xs" ref={boxRef}>
          <input
            value={term}
            onChange={(e) => {
              setTerm(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            placeholder="Search products, parts, suppliers…"
            className="w-full rounded-lg border border-ink-700 bg-ink-900 px-3 py-1.5 text-sm text-slate-200 placeholder:text-slate-500 focus:border-accent-500 focus:outline-none"
          />
          {open && term.trim() && (
            <div className="absolute right-0 top-full mt-2 w-80 overflow-hidden rounded-xl border border-ink-700 bg-ink-900 shadow-xl">
              {results.length === 0 ? (
                <p className="px-4 py-3 text-sm text-slate-500">No matches for "{term}"</p>
              ) : (
                <ul className="max-h-80 overflow-y-auto scrollbar-thin">
                  {results.map((r) => (
                    <li key={`${r.type}-${r.id}`}>
                      <button
                        onClick={() => goTo(r)}
                        className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm text-slate-200 hover:bg-ink-800"
                      >
                        <span className="truncate">{r.name}</span>
                        <span className="shrink-0 text-xs text-slate-500">{r.type}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
