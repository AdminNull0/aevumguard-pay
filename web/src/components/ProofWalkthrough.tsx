import { useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, ShieldCheck } from "lucide-react";
import { shortAddress, type AevumManifest } from "../lib/aevum";

interface ProofWalkthroughProps {
  manifest: AevumManifest;
}

export function ProofWalkthrough({ manifest }: ProofWalkthroughProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const proofs = manifest.proofs ?? [];

  return (
    <section
      id="walkthrough"
      data-tour="walkthrough"
      aria-label="On-Chain Aevum Lifecycle Proof Walkthrough"
      className="ag-panel p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-4 w-4 text-[var(--ag-accent)]" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-semibold tracking-tight">
              Verified On-Chain Aevum (`44005`) Lifecycle Proofs
            </h2>
            <p className="text-xs text-[var(--ag-text-muted)]">
              Inspect real Aevum Testnet `tUSD8` transactions recorded by `AevumGuardVault` without
              requiring a connected wallet.
            </p>
          </div>
        </div>

        {proofs.length > 0 ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={activeIdx === 0}
              onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
              className="ag-subpanel ag-interactive inline-flex min-h-8 items-center gap-1 px-2.5 py-1 text-xs font-medium disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Prev</span>
            </button>
            <button
              type="button"
              disabled={activeIdx >= proofs.length - 1}
              onClick={() => setActiveIdx((i) => Math.min(proofs.length - 1, i + 1))}
              className="ag-subpanel ag-interactive inline-flex min-h-8 items-center gap-1 px-2.5 py-1 text-xs font-medium disabled:opacity-40"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>

      {proofs.length === 0 ? (
        <div className="ag-subpanel p-4 text-xs text-[var(--ag-text-secondary)] space-y-2">
          <p className="font-medium text-[var(--ag-text-primary)]">
            Awaiting Live Aevum Testnet (`44005`) Contract Deployment & Proof Loop
          </p>
          <p className="text-[var(--ag-text-muted)]">
            Official `tUSD8` (`{manifest.contracts.tusd8}`) and RPC (`{manifest.chain.rpcUrl}`) are
            active above. Fund the throwaway deployer with `tQDAY` + `tUSD8`, then run{" "}
            <code className="font-mono text-[var(--ag-accent)]">npm run deploy:aevum</code> and{" "}
            <code className="font-mono text-[var(--ag-accent)]">npm run prove:aevum</code> to
            populate verifiable Aevum explorer transactions here.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="tablist" aria-label="Aevum proof steps">
            {proofs.map((p, idx) => {
              const selected = idx === activeIdx;
              return (
                <button
                  key={p.step}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveIdx(idx)}
                  className={`ag-interactive rounded-lg border px-3 py-2 text-start text-xs ag-tabular ${
                    selected
                      ? "border-[color-mix(in_oklch,var(--ag-accent)_65%,transparent)] bg-[var(--ag-accent-tint)]"
                      : "border-[var(--ag-border-subtle)] bg-[var(--ag-surface-recessed)] hover:border-[var(--ag-border-strong)]"
                  }`}
                >
                  <div className="font-mono font-semibold text-[var(--ag-accent)]">Step #{p.step}</div>
                  <div className="mt-1 font-medium text-[var(--ag-text-primary)] line-clamp-1">{p.label}</div>
                </button>
              );
            })}
          </div>

          {proofs[activeIdx] ? (
            <div className="ag-subpanel p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--ag-text-primary)]">
                  Step #{proofs[activeIdx].step} · {proofs[activeIdx].label}
                </h3>
                <a
                  href={`${manifest.chain.explorerUrl}/tx/${proofs[activeIdx].txHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded border border-[var(--ag-border-subtle)] bg-[var(--ag-surface-panel)] px-2.5 py-1 font-mono text-[11px] text-[var(--ag-accent)]"
                >
                  <span>Primary Tx: {shortAddress(proofs[activeIdx].txHash)}</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
              <p className="text-[var(--ag-text-secondary)]">{proofs[activeIdx].detail}</p>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
