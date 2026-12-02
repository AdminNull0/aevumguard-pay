import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";

export interface PaletteAction {
  id: string;
  group: string;
  label: string;
  hint?: string;
  href?: string;
  onSelect?: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  actions: PaletteAction[];
}

export function CommandPalette({ open, onClose, actions }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const q = query.trim().toLowerCase();
  const filtered = q
    ? actions.filter(
        (a) =>
          a.label.toLowerCase().includes(q) ||
          a.group.toLowerCase().includes(q) ||
          (a.hint ?? "").toLowerCase().includes(q)
      )
    : actions;

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === "Enter" && filtered[activeIndex]) {
        e.preventDefault();
        const chosen = filtered[activeIndex];
        if (chosen.href) window.open(chosen.href, "_blank", "noopener,noreferrer");
        chosen.onSelect?.();
        onClose();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, filtered, activeIndex, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-20"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="ag-panel w-full max-w-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[var(--ag-border-subtle)] px-4 py-3">
          <Search className="h-4 w-4 text-[var(--ag-accent)]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Jump to module, Aevum explorer, or action…"
            className="w-full rounded bg-transparent px-1 py-0.5 text-sm text-[var(--ag-text-primary)] placeholder:text-[var(--ag-text-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ag-accent)]"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="ag-subpanel inline-flex h-8 w-8 items-center justify-center text-[var(--ag-text-secondary)] hover:text-[var(--ag-text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ul role="listbox" className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <li className="px-3 py-6 text-center text-xs text-[var(--ag-text-muted)]">
              No matching commands.
            </li>
          ) : (
            filtered.map((item, idx) => {
              const selected = idx === activeIndex;
              return (
                <li key={item.id} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    onClick={() => {
                      if (item.href) window.open(item.href, "_blank", "noopener,noreferrer");
                      item.onSelect?.();
                      onClose();
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-start text-xs ${
                      selected
                        ? "bg-[var(--ag-accent-tint)] text-[var(--ag-text-primary)]"
                        : "text-[var(--ag-text-secondary)] hover:bg-[var(--ag-surface-recessed)]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="rounded border border-[var(--ag-border-subtle)] px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-[var(--ag-text-muted)]">
                        {item.group}
                      </span>
                      <span className="font-medium">{item.label}</span>
                    </div>
                    {item.hint ? (
                      <span className="font-mono text-[11px] text-[var(--ag-text-muted)]">
                        {item.hint}
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
