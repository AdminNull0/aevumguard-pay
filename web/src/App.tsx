import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  CheckCircle2,
  Command,
  ExternalLink,
  PlusCircle,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Undo2,
  Wallet,
} from "lucide-react";
import {
  createPublicClient,
  createWalletClient,
  custom,
  http,
  keccak256,
  parseUnits,
  toHex,
  type Address,
  type EIP1193Provider,
} from "viem";
import { BrandMark } from "./components/BrandMark";
import { CommandPalette, type PaletteAction } from "./components/CommandPalette";
import { ProofWalkthrough } from "./components/ProofWalkthrough";
import {
  AEVUM_CHAIN,
  TUSD8_ABI,
  VAULT_ABI,
  fetchAevumTelemetry,
  formatTusd8,
  isValidAddress,
  paymentStatusLabel,
  shortAddress,
  type LiveAevumTelemetry,
} from "./lib/aevum";

declare global {
  interface Window {
    ethereum?: EIP1193Provider;
  }
}

interface AiAdvisory {
  riskLevel: "LOW" | "MEDIUM" | "HIGH";
  recommendedCancelWindowSec: number;
  rationale: string;
  flags: string[];
  model?: string;
}

function statusPillClass(status: "PENDING" | "SETTLED" | "CANCELLED"): string {
  if (status === "SETTLED") {
    return "text-[var(--ag-green)] bg-[var(--ag-green-tint)] border-[color-mix(in_oklch,var(--ag-green)_45%,transparent)]";
  }
  if (status === "CANCELLED") {
    return "text-[var(--ag-amber)] bg-[var(--ag-amber-tint)] border-[color-mix(in_oklch,var(--ag-amber)_45%,transparent)]";
  }
  return "text-[var(--ag-accent)] bg-[var(--ag-accent-tint)] border-[color-mix(in_oklch,var(--ag-accent)_45%,transparent)]";
}

export default function App() {
  const [telemetry, setTelemetry] = useState<LiveAevumTelemetry | null>(null);
  const [loading, setLoading] = useState(true);
  const [walletAddress, setWalletAddress] = useState<Address | null>(null);
  const [txNotice, setTxNotice] = useState<{ kind: "idle" | "pending" | "ok" | "error"; message: string }>({
    kind: "idle",
    message: "",
  });
  const [density, setDensity] = useState<"compact" | "standard">("compact");
  const [paletteOpen, setPaletteOpen] = useState(false);

  // CoP form state
  const [copHandle, setCopHandle] = useState("vendor.aevum");
  const [copAddress, setCopAddress] = useState("0x456569838f1d43009A91ebA4263147Afd7233483");
  const [copMetaNote, setCopMetaNote] = useState("AevumCloud Services · KYB Verified");
  const [copLookup, setCopLookup] = useState<{
    checked: boolean;
    matched: boolean;
    registered: boolean;
    registeredAddress: string;
  } | null>(null);

  // Guarded escrow form state
  const [escrowHandle, setEscrowHandle] = useState("vendor.aevum");
  const [escrowRecipient, setEscrowRecipient] = useState("");
  const [escrowAmount, setEscrowAmount] = useState("5.00");
  const [cancelWindowSec, setCancelWindowSec] = useState("120");
  const [invoiceRef, setInvoiceRef] = useState("INV-2026-101");

  // AI Pre-Flight state
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiAdvisory | null>(null);

  // AI Agent card form state
  const [treasuryAmount, setTreasuryAmount] = useState("25.00");
  const [agentAddr, setAgentAddr] = useState("");
  const [agentDid, setAgentDid] = useState("erc8004:aevum:procurement-bot-1");
  const [agentMaxTx, setAgentMaxTx] = useState("10.00");
  const [agentDailyLimit, setAgentDailyLimit] = useState("40.00");

  const paletteTriggerRef = useRef<HTMLButtonElement | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const next = await fetchAevumTelemetry(walletAddress);
      setTelemetry(next);
    } finally {
      setLoading(false);
    }
  }, [walletAddress]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 8000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function closePalette() {
    setPaletteOpen(false);
    requestAnimationFrame(() => paletteTriggerRef.current?.focus());
  }

  const vaultAddr = telemetry?.manifest.contracts.vault ?? "";
  const hasVault = isValidAddress(vaultAddr);
  const tusdAddr = telemetry?.manifest.contracts.tusd8 ?? "0x456569838f1d43009A91ebA4263147Afd7233483";
  const dec = telemetry?.manifest.contracts.tusd8Decimals ?? 6;

  async function addAevumNetwork() {
    if (!window.ethereum) {
      setTxNotice({
        kind: "error",
        message: "No EIP-1193 wallet detected. Install MetaMask or Rabby to add Aevum Testnet (44005).",
      });
      return;
    }
    try {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: `0x${AEVUM_CHAIN.id.toString(16)}`,
            chainName: AEVUM_CHAIN.name,
            nativeCurrency: AEVUM_CHAIN.nativeCurrency,
            rpcUrls: [AEVUM_CHAIN.rpcUrls.default.http[0]],
            blockExplorerUrls: [AEVUM_CHAIN.blockExplorers.default.url],
          },
        ],
      });
      setTxNotice({ kind: "ok", message: "QDay Aevum Testnet (Chain ID 44005) added to wallet." });
    } catch (err) {
      setTxNotice({
        kind: "error",
        message: err instanceof Error ? err.message : "Failed to add Aevum network.",
      });
    }
  }

  async function connectWallet() {
    if (!window.ethereum) {
      setTxNotice({
        kind: "error",
        message: "No EIP-1193 wallet detected. Install MetaMask or Rabby to submit live Aevum transactions.",
      });
      return;
    }
    try {
      const accounts = (await window.ethereum.request({ method: "eth_requestAccounts" })) as Address[];
      if (accounts[0]) {
        setWalletAddress(accounts[0]);
        setTxNotice({ kind: "ok", message: `Connected wallet ${shortAddress(accounts[0])}` });
      }
    } catch (err) {
      setTxNotice({
        kind: "error",
        message: err instanceof Error ? err.message : "Wallet connection rejected.",
      });
    }
  }

  async function runWalletTx(action: () => Promise<`0x${string}`>, label: string) {
    if (!window.ethereum || !walletAddress) {
      setTxNotice({ kind: "error", message: "Connect an EIP-1193 wallet first." });
      return;
    }
    setTxNotice({ kind: "pending", message: `Submitting ${label} on Aevum 44005…` });
    try {
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: `0x${AEVUM_CHAIN.id.toString(16)}` }],
      });
      const hash = await action();
      setTxNotice({ kind: "ok", message: `${label} submitted: ${hash}` });
      await refresh();
    } catch (err) {
      setTxNotice({
        kind: "error",
        message: err instanceof Error ? err.message : `${label} failed.`,
      });
    }
  }

  async function handleVerifyCoP() {
    if (!hasVault || !isValidAddress(copAddress)) {
      setTxNotice({
        kind: "error",
        message: hasVault ? "Enter a valid 0x payee address." : "Deploy AevumGuardVault to Aevum 44005 first.",
      });
      return;
    }
    try {
      const client = createPublicClient({
        chain: AEVUM_CHAIN,
        transport: http(telemetry?.manifest.chain.rpcUrl || "https://rpc-test.qday.info"),
      });
      const [matched, registered, registeredAddress] = await client.readContract({
        address: vaultAddr as Address,
        abi: VAULT_ABI,
        functionName: "verifyPayee",
        args: [copHandle.trim(), copAddress as Address],
      });
      setCopLookup({ checked: true, matched, registered, registeredAddress });
    } catch (err) {
      setTxNotice({
        kind: "error",
        message: err instanceof Error ? err.message : "CoP lookup failed.",
      });
    }
  }

  async function handleRegisterPayee() {
    if (!hasVault) return;
    await runWalletTx(async () => {
      const client = createWalletClient({
        account: walletAddress!,
        chain: AEVUM_CHAIN,
        transport: custom(window.ethereum!),
      });
      return client.writeContract({
        address: vaultAddr as Address,
        abi: VAULT_ABI,
        functionName: "registerPayee",
        args: [copHandle.trim(), keccak256(toHex(copMetaNote.trim()))],
      });
    }, `Register CoP handle "${copHandle.trim()}"`);
  }

  async function handleCreateEscrow() {
    if (!hasVault || !isValidAddress(escrowRecipient) || !isValidAddress(tusdAddr)) {
      setTxNotice({ kind: "error", message: "Enter a valid recipient address and ensure vault is deployed." });
      return;
    }
    const amt = parseUnits(escrowAmount || "0", dec);
    const win = BigInt(cancelWindowSec || "120");
    await runWalletTx(async () => {
      const client = createWalletClient({
        account: walletAddress!,
        chain: AEVUM_CHAIN,
        transport: custom(window.ethereum!),
      });
      await client.writeContract({
        address: tusdAddr as Address,
        abi: TUSD8_ABI,
        functionName: "approve",
        args: [vaultAddr as Address, amt],
      });
      return client.writeContract({
        address: vaultAddr as Address,
        abi: VAULT_ABI,
        functionName: "createGuardedPayment",
        args: [escrowHandle.trim(), escrowRecipient as Address, amt, win, invoiceRef.trim()],
      });
    }, `Escrow ${escrowAmount} tUSD8`);
  }

  async function handlePaymentAction(kind: "cancel" | "release" | "settle", id: bigint) {
    if (!hasVault) return;
    await runWalletTx(async () => {
      const client = createWalletClient({
        account: walletAddress!,
        chain: AEVUM_CHAIN,
        transport: custom(window.ethereum!),
      });
      const fn =
        kind === "cancel" ? "cancelPayment" : kind === "release" ? "releaseNow" : "settlePayment";
      return client.writeContract({
        address: vaultAddr as Address,
        abi: VAULT_ABI,
        functionName: fn,
        args: [id],
      });
    }, `${kind} payment #${id.toString()}`);
  }

  async function handleDepositTreasury() {
    if (!hasVault || !isValidAddress(tusdAddr)) return;
    const amt = parseUnits(treasuryAmount || "0", dec);
    await runWalletTx(async () => {
      const client = createWalletClient({
        account: walletAddress!,
        chain: AEVUM_CHAIN,
        transport: custom(window.ethereum!),
      });
      await client.writeContract({
        address: tusdAddr as Address,
        abi: TUSD8_ABI,
        functionName: "approve",
        args: [vaultAddr as Address, amt],
      });
      return client.writeContract({
        address: vaultAddr as Address,
        abi: VAULT_ABI,
        functionName: "depositTreasury",
        args: [amt],
      });
    }, `Deposit ${treasuryAmount} tUSD8 to Agent Treasury`);
  }

  async function handleConfigureAgent() {
    if (!hasVault || !isValidAddress(agentAddr)) {
      setTxNotice({ kind: "error", message: "Enter a valid 0x agent signer address." });
      return;
    }
    await runWalletTx(async () => {
      const client = createWalletClient({
        account: walletAddress!,
        chain: AEVUM_CHAIN,
        transport: custom(window.ethereum!),
      });
      return client.writeContract({
        address: vaultAddr as Address,
        abi: VAULT_ABI,
        functionName: "configureAgentPolicy",
        args: [
          agentAddr as Address,
          agentDid.trim(),
          parseUnits(agentMaxTx || "10", dec),
          parseUnits(agentDailyLimit || "40", dec),
          180n,
          true,
          true,
        ],
      });
    }, `Configure AI agent ${shortAddress(agentAddr)}`);
  }

  async function handleRunAiPreFlight() {
    setAiError(null);
    setAiResult(null);
    const endpoint =
      import.meta.env.VITE_RISK_API_URL?.trim() || "https://aevumguard-risk-worker.admin-null0.workers.dev";
    if (!endpoint) {
      setAiError("Fail-closed: VITE_RISK_API_URL is not configured yet. On-chain CoP and spend caps remain strictly active.");
      return;
    }
    setAiLoading(true);
    try {
      const res = await fetch(`${endpoint.replace(/\/$/, "")}/api/risk-check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          handle: escrowHandle.trim(),
          expectedPayee: isValidAddress(escrowRecipient) ? escrowRecipient : tusdAddr,
          amount: Number(escrowAmount || "1"),
          memo: invoiceRef.trim(),
          senderType: "human",
          copRegistered: Boolean(copLookup?.registered),
          copMatched: Boolean(copLookup?.matched),
        }),
      });
      const json = (await res.json()) as AiAdvisory & { message?: string; error?: string };
      if (!res.ok) {
        setAiError(json.message || json.error || `AI risk worker returned HTTP ${res.status}`);
        return;
      }
      setAiResult(json);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Failed to reach AI Risk Worker.");
    } finally {
      setAiLoading(false);
    }
  }

  const paletteActions = useMemo<PaletteAction[]>(
    () => [
      {
        id: "nav-posture",
        group: "Navigate",
        label: "Jump to Treasury Posture & AI Pre-Flight",
        hint: "#posture",
        onSelect: () => document.getElementById("posture")?.scrollIntoView({ behavior: "smooth" }),
      },
      {
        id: "nav-workbench",
        group: "Navigate",
        label: "Jump to 3-Pillar Payment Guard Workbench",
        hint: "#workbench",
        onSelect: () => document.getElementById("workbench")?.scrollIntoView({ behavior: "smooth" }),
      },
      {
        id: "nav-ledger",
        group: "Navigate",
        label: "Jump to Payment Audit Ledger",
        hint: "#ledger",
        onSelect: () => document.getElementById("ledger")?.scrollIntoView({ behavior: "smooth" }),
      },
      {
        id: "add-aevum",
        group: "Wallet",
        label: "Add QDay Aevum Testnet (Chain ID 44005) to MetaMask",
        hint: "0xABE5",
        onSelect: () => void addAevumNetwork(),
      },
      {
        id: "exp-aevum",
        group: "Explorer",
        label: "Open Aevum Testnet Explorer",
        hint: "explorer-test.qday.info",
        href: "https://explorer-test.qday.info",
      },
      {
        id: "exp-faucet",
        group: "Faucet",
        label: "Open QDay tQDAY Testnet Faucet",
        hint: "faucet.qday.info",
        href: "https://faucet.qday.info/en",
      },
    ],
    []
  );

  return (
    <div className="min-h-screen ag-grid-bg bg-[var(--ag-surface-canvas)] text-[var(--ag-text-primary)]">
      <header className="sticky top-0 z-30 border-b border-[var(--ag-border-subtle)] bg-[color-mix(in_oklch,var(--ag-surface-canvas)_92%,transparent)] backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <BrandMark />

          <div className="flex flex-wrap items-center gap-2" data-tour="heartbeats">
            <div className="ag-subpanel ag-tabular flex items-center gap-2 px-3 py-1.5 text-xs">
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  telemetry?.rpcOnline ? "bg-[var(--ag-green)]" : "bg-[var(--ag-red)]"
                }`}
              />
              <span className="font-medium">Aevum 44005</span>
              <span className="text-[var(--ag-text-muted)]">
                {telemetry?.rpcOnline && telemetry.blockNumber !== null
                  ? `#${telemetry.blockNumber.toString()} · ${telemetry.rttMs ?? 0}ms`
                  : "Offline"}
              </span>
            </div>
            <div className="ag-subpanel ag-tabular flex items-center gap-2 px-3 py-1.5 text-xs">
              <span className="text-[var(--ag-text-muted)]">tUSD8 Supply:</span>
              <span className="font-semibold text-[var(--ag-accent)]">
                {telemetry?.tusd8Supply !== null && telemetry?.tusd8Supply !== undefined
                  ? `${formatTusd8(telemetry.tusd8Supply, dec)} tUSD8`
                  : "—"}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void addAevumNetwork()}
              className="ag-subpanel ag-interactive inline-flex min-h-9 items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--ag-text-secondary)] hover:text-[var(--ag-text-primary)]"
            >
              <PlusCircle className="h-3.5 w-3.5 text-[var(--ag-accent)]" aria-hidden="true" />
              <span>Add Aevum</span>
            </button>

            <button
              ref={paletteTriggerRef}
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="ag-subpanel ag-interactive inline-flex min-h-9 items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--ag-text-secondary)] hover:text-[var(--ag-text-primary)]"
            >
              <Command className="h-3.5 w-3.5 text-[var(--ag-accent)]" aria-hidden="true" />
              <span>⌘K</span>
            </button>

            <button
              type="button"
              onClick={() => void refresh()}
              aria-label="Refresh Aevum telemetry"
              className="ag-subpanel ag-interactive inline-flex min-h-9 min-w-9 items-center justify-center px-2.5 text-[var(--ag-text-secondary)] hover:text-[var(--ag-text-primary)]"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => void connectWallet()}
              className="ag-interactive inline-flex min-h-9 items-center gap-2 rounded-lg border border-[color-mix(in_oklch,var(--ag-accent)_50%,transparent)] bg-[var(--ag-accent-tint)] px-3.5 py-1.5 text-xs font-semibold text-[var(--ag-text-primary)]"
            >
              <Wallet className="h-3.5 w-3.5 text-[var(--ag-accent)]" aria-hidden="true" />
              <span>{walletAddress ? shortAddress(walletAddress) : "Connect Wallet"}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {txNotice.kind !== "idle" ? (
          <div
            role="status"
            aria-live="polite"
            className={`ag-panel flex items-center justify-between gap-3 px-4 py-3 text-xs ${
              txNotice.kind === "error"
                ? "border-[color-mix(in_oklch,var(--ag-red)_50%,transparent)] text-[var(--ag-red)]"
                : "border-[color-mix(in_oklch,var(--ag-green)_45%,transparent)] text-[var(--ag-text-primary)]"
            }`}
          >
            <span className="font-mono break-all">{txNotice.message}</span>
            <button
              type="button"
              onClick={() => setTxNotice({ kind: "idle", message: "" })}
              className="text-[var(--ag-text-muted)] hover:text-[var(--ag-text-primary)]"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {/* Hero Strip: Protocol Posture + AI Pre-Flight Risk Screen */}
        <section id="posture" className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="ag-panel p-5 lg:col-span-7 flex flex-col justify-between gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-[var(--ag-text-muted)]">
                  Programmable tUSD8 Payment Protection
                </p>
                <h1 className="mt-1 text-2xl font-semibold tracking-tight">
                  Confirmation of Payee, Cancellable Escrow &amp; AI Agent Caps
                </h1>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold ${
                  hasVault
                    ? "text-[var(--ag-green)] bg-[var(--ag-green-tint)] border-[color-mix(in_oklch,var(--ag-green)_45%,transparent)]"
                    : "text-[var(--ag-amber)] bg-[var(--ag-amber-tint)] border-[color-mix(in_oklch,var(--ag-amber)_45%,transparent)]"
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{hasVault ? "VAULT LIVE · 44005" : "AWAITING VAULT DEPLOY"}</span>
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs ag-tabular">
              <div className="ag-subpanel p-3.5">
                <div className="text-[var(--ag-text-muted)]">Registered Payees</div>
                <div className="mt-1 text-lg font-semibold">
                  {telemetry?.stats ? telemetry.stats.registeredPayeeCount.toString() : "—"}
                </div>
              </div>
              <div className="ag-subpanel p-3.5">
                <div className="text-[var(--ag-text-muted)]">Settled tUSD8</div>
                <div className="mt-1 text-lg font-semibold text-[var(--ag-green)]">
                  {telemetry?.stats ? formatTusd8(telemetry.stats.totalSettledVolume, dec) : "—"}
                </div>
              </div>
              <div className="ag-subpanel p-3.5">
                <div className="text-[var(--ag-text-muted)]">Recovered (Cancelled)</div>
                <div className="mt-1 text-lg font-semibold text-[var(--ag-accent)]">
                  {telemetry?.stats ? formatTusd8(telemetry.stats.totalProtectedVolume, dec) : "—"}
                </div>
              </div>
              <div className="ag-subpanel p-3.5">
                <div className="text-[var(--ag-text-muted)]">Wallet / Treasury</div>
                <div className="mt-1 text-sm font-semibold">
                  {telemetry?.walletTusd8 !== null && telemetry?.walletTusd8 !== undefined
                    ? `${formatTusd8(telemetry.walletTusd8, dec)} / ${formatTusd8(telemetry.walletTreasury ?? 0n, dec)}`
                    : "Connect wallet"}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ag-border-subtle)] pt-3 text-xs text-[var(--ag-text-muted)]">
              <div className="flex flex-wrap items-center gap-3 font-mono">
                <span>tUSD8 ({dec} dec): {shortAddress(tusdAddr)}</span>
                <span>Vault: {hasVault ? shortAddress(vaultAddr) : "Pending deploy"}</span>
              </div>
              <div className="flex items-center gap-3">
                <a
                  href={`${telemetry?.manifest.chain.explorerUrl ?? "https://explorer-test.qday.info"}/address/${hasVault ? vaultAddr : tusdAddr}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[var(--ag-accent)]"
                >
                  <span>Aevum Explorer</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
                <a
                  href="https://faucet.qday.info/en"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[var(--ag-accent)]"
                >
                  <span>Faucet</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>

          <div className="ag-panel p-5 lg:col-span-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[var(--ag-accent)]" aria-hidden="true" />
                <h2 className="text-sm font-semibold tracking-tight">
                  Fail-Closed AI Risk Pre-Flight (Advisory Only)
                </h2>
              </div>
              <button
                type="button"
                disabled={aiLoading}
                onClick={() => void handleRunAiPreFlight()}
                className="ag-subpanel ag-interactive min-h-8 px-3 py-1 text-xs font-semibold text-[var(--ag-accent)] disabled:opacity-50"
              >
                {aiLoading ? "Analyzing…" : "Run AI Screen"}
              </button>
            </div>

            <p className="text-xs leading-relaxed text-[var(--ag-text-secondary)]">
              Calls our Zero-Trust Cloudflare Worker + Groq screener before signing. On-chain CoP and
              AI agent spend caps enforce hard limits independently—even if the AI advisory is offline.
            </p>

            {aiError ? (
              <div className="ag-subpanel border-[color-mix(in_oklch,var(--ag-amber)_45%,transparent)] p-3 text-xs text-[var(--ag-amber)]">
                {aiError}
              </div>
            ) : aiResult ? (
              <div className="ag-subpanel p-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--ag-text-primary)]">
                    Risk: {aiResult.riskLevel} · Suggested Window: {aiResult.recommendedCancelWindowSec}s
                  </span>
                  <span className="font-mono text-[10px] text-[var(--ag-text-muted)]">
                    {aiResult.model}
                  </span>
                </div>
                <p className="text-[var(--ag-text-secondary)]">{aiResult.rationale}</p>
              </div>
            ) : (
              <div className="ag-subpanel p-3 text-xs text-[var(--ag-text-muted)]">
                Click <strong className="text-[var(--ag-text-primary)]">Run AI Screen</strong> after
                configuring recipient &amp; amount below to inspect live pre-flight risk signals.
              </div>
            )}
          </div>
        </section>

        {/* 3-Column Interactive Guard Workbench */}
        <section id="workbench" className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Column 1: CoP Payee Registry */}
          <article className="ag-panel p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ag-accent)]">
                  1 · Confirmation of Payee
                </span>
                <CheckCircle2 className="h-4 w-4 text-[var(--ag-accent)]" aria-hidden="true" />
              </div>
              <h2 className="text-base font-semibold">Bind &amp; Verify `.aevum` Payees</h2>
              <div className="space-y-2 text-xs">
                <label className="block space-y-1">
                  <span className="text-[var(--ag-text-muted)]">Payee Handle</span>
                  <input
                    type="text"
                    value={copHandle}
                    onChange={(e) => setCopHandle(e.target.value)}
                    className="ag-subpanel w-full px-3 py-2 font-mono text-xs"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[var(--ag-text-muted)]">Expected Payout Address</span>
                  <input
                    type="text"
                    value={copAddress}
                    onChange={(e) => setCopAddress(e.target.value)}
                    className="ag-subpanel w-full px-3 py-2 font-mono text-xs"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[var(--ag-text-muted)]">KYB / Invoice Metadata Note</span>
                  <input
                    type="text"
                    value={copMetaNote}
                    onChange={(e) => setCopMetaNote(e.target.value)}
                    className="ag-subpanel w-full px-3 py-2 text-xs"
                  />
                </label>
              </div>
              {copLookup ? (
                <div className="ag-subpanel p-2.5 text-xs">
                  {copLookup.matched ? (
                    <span className="text-[var(--ag-green)] font-medium">
                      Matched registered payee: {shortAddress(copLookup.registeredAddress)}
                    </span>
                  ) : copLookup.registered ? (
                    <span className="text-[var(--ag-red)] font-medium">
                      MISMATCH: handle belongs to {shortAddress(copLookup.registeredAddress)}
                    </span>
                  ) : (
                    <span className="text-[var(--ag-amber)] font-medium">Handle not registered yet.</span>
                  )}
                </div>
              ) : null}
            </div>

            <div className="flex items-center gap-2 border-t border-[var(--ag-border-subtle)] pt-3">
              <button
                type="button"
                disabled={!hasVault}
                onClick={() => void handleVerifyCoP()}
                className="ag-subpanel ag-interactive flex-1 min-h-9 px-3 py-2 text-xs font-medium disabled:opacity-45"
              >
                Verify Handle
              </button>
              <button
                type="button"
                disabled={!hasVault || !walletAddress}
                onClick={() => void handleRegisterPayee()}
                className="ag-interactive flex-1 min-h-9 rounded-lg border border-[color-mix(in_oklch,var(--ag-accent)_50%,transparent)] bg-[var(--ag-accent-tint)] px-3 py-2 text-xs font-semibold disabled:opacity-45"
              >
                Register Self
              </button>
            </div>
          </article>

          {/* Column 2: Time-Locked Cancellable Escrow */}
          <article className="ag-panel p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ag-accent)]">
                  2 · Cancellable tUSD8 Escrow
                </span>
                <Undo2 className="h-4 w-4 text-[var(--ag-accent)]" aria-hidden="true" />
              </div>
              <h2 className="text-base font-semibold">Time-Locked Guarded Transfer</h2>
              <div className="space-y-2 text-xs">
                <label className="block space-y-1">
                  <span className="text-[var(--ag-text-muted)]">Verified Handle</span>
                  <input
                    type="text"
                    value={escrowHandle}
                    onChange={(e) => setEscrowHandle(e.target.value)}
                    className="ag-subpanel w-full px-3 py-2 font-mono text-xs"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[var(--ag-text-muted)]">Recipient Address</span>
                  <input
                    type="text"
                    value={escrowRecipient}
                    placeholder="0x..."
                    onChange={(e) => setEscrowRecipient(e.target.value)}
                    className="ag-subpanel w-full px-3 py-2 font-mono text-xs"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-[var(--ag-text-muted)]">Amount (tUSD8)</span>
                    <input
                      type="number"
                      min="0.01"
                      step="0.5"
                      value={escrowAmount}
                      onChange={(e) => setEscrowAmount(e.target.value)}
                      className="ag-subpanel ag-tabular w-full px-3 py-2 text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[var(--ag-text-muted)]">Cancel Window (s)</span>
                    <input
                      type="number"
                      min="0"
                      max="604800"
                      value={cancelWindowSec}
                      onChange={(e) => setCancelWindowSec(e.target.value)}
                      className="ag-subpanel ag-tabular w-full px-3 py-2 text-xs"
                    />
                  </label>
                </div>
                <label className="block space-y-1">
                  <span className="text-[var(--ag-text-muted)]">Invoice Reference</span>
                  <input
                    type="text"
                    value={invoiceRef}
                    onChange={(e) => setInvoiceRef(e.target.value)}
                    className="ag-subpanel w-full px-3 py-2 font-mono text-xs"
                  />
                </label>
              </div>
            </div>

            <button
              type="button"
              disabled={!hasVault || !walletAddress}
              onClick={() => void handleCreateEscrow()}
              className="ag-interactive w-full min-h-9 rounded-lg border border-[color-mix(in_oklch,var(--ag-accent)_50%,transparent)] bg-[var(--ag-accent-tint)] px-3 py-2 text-xs font-semibold disabled:opacity-45"
            >
              Approve &amp; Escrow tUSD8
            </button>
          </article>

          {/* Column 3: Scoped AI Agent Authorization Cards */}
          <article className="ag-panel p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ag-accent)]">
                  3 · Scoped AI Agent Card
                </span>
                <Bot className="h-4 w-4 text-[var(--ag-accent)]" aria-hidden="true" />
              </div>
              <h2 className="text-base font-semibold">Treasury Caps &amp; Kill-Switch</h2>
              <div className="space-y-2 text-xs">
                <div className="flex items-end gap-2">
                  <label className="flex-1 space-y-1">
                    <span className="text-[var(--ag-text-muted)]">Fund Treasury (tUSD8)</span>
                    <input
                      type="number"
                      min="0.1"
                      step="1"
                      value={treasuryAmount}
                      onChange={(e) => setTreasuryAmount(e.target.value)}
                      className="ag-subpanel ag-tabular w-full px-3 py-2 text-xs"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={!hasVault || !walletAddress}
                    onClick={() => void handleDepositTreasury()}
                    className="ag-subpanel ag-interactive min-h-9 px-3 py-2 text-xs font-medium disabled:opacity-45"
                  >
                    Deposit
                  </button>
                </div>

                <label className="block space-y-1">
                  <span className="text-[var(--ag-text-muted)]">Agent Signer Address</span>
                  <input
                    type="text"
                    value={agentAddr}
                    placeholder="0x..."
                    onChange={(e) => setAgentAddr(e.target.value)}
                    className="ag-subpanel w-full px-3 py-2 font-mono text-xs"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[var(--ag-text-muted)]">Agent DID (ERC-8004)</span>
                  <input
                    type="text"
                    value={agentDid}
                    onChange={(e) => setAgentDid(e.target.value)}
                    className="ag-subpanel w-full px-3 py-2 font-mono text-xs"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-[var(--ag-text-muted)]">Max / Tx</span>
                    <input
                      type="number"
                      min="0.01"
                      value={agentMaxTx}
                      onChange={(e) => setAgentMaxTx(e.target.value)}
                      className="ag-subpanel ag-tabular w-full px-3 py-2 text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[var(--ag-text-muted)]">Daily Cap</span>
                    <input
                      type="number"
                      min="0.01"
                      value={agentDailyLimit}
                      onChange={(e) => setAgentDailyLimit(e.target.value)}
                      className="ag-subpanel ag-tabular w-full px-3 py-2 text-xs"
                    />
                  </label>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={!hasVault || !walletAddress}
              onClick={() => void handleConfigureAgent()}
              className="ag-interactive w-full min-h-9 rounded-lg border border-[color-mix(in_oklch,var(--ag-accent)_50%,transparent)] bg-[var(--ag-accent-tint)] px-3 py-2 text-xs font-semibold disabled:opacity-45"
            >
              Authorize Agent Card
            </button>
          </article>
        </section>

        <ProofWalkthrough manifest={telemetry?.manifest ?? { mode: "testnet", deployedAt: "", chain: { chainId: 44005, name: "QDay Aevum Testnet", rpcUrl: "https://rpc-test.qday.info", explorerUrl: "https://explorer-test.qday.info", faucetUrl: "https://faucet.qday.info/en", nativeSymbol: "tQDAY" }, contracts: { tusd8: tusdAddr, tusd8Decimals: dec, vault: "", deployTxHash: "" }, proofs: [] }} />

        {/* Audit Ledger */}
        <section id="ledger" className="ag-panel overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ag-border-subtle)] px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold tracking-tight">
                Live tUSD8 Escrow &amp; Agent Payment Ledger
              </h2>
              <p className="mt-0.5 text-xs text-[var(--ag-text-muted)]">
                Direct on-chain state from `AevumGuardVault.getRecentPayments(25)` on Aevum 44005.
              </p>
            </div>
            <div className="ag-subpanel flex items-center p-0.5 text-xs" role="group" aria-label="Table density">
              <button
                type="button"
                onClick={() => setDensity("compact")}
                className={`rounded-md px-2.5 py-1 font-medium ${
                  density === "compact"
                    ? "bg-[var(--ag-accent-tint)] text-[var(--ag-text-primary)]"
                    : "text-[var(--ag-text-secondary)]"
                }`}
              >
                Compact
              </button>
              <button
                type="button"
                onClick={() => setDensity("standard")}
                className={`rounded-md px-2.5 py-1 font-medium ${
                  density === "standard"
                    ? "bg-[var(--ag-accent-tint)] text-[var(--ag-text-primary)]"
                    : "text-[var(--ag-text-secondary)]"
                }`}
              >
                Standard
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-start text-xs">
              <thead>
                <tr className="border-b border-[var(--ag-border-subtle)] bg-[var(--ag-surface-recessed)] text-[var(--ag-text-secondary)]">
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">ID</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">Handle</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">Source</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">Recipient</th>
                  <th scope="col" className="px-4 py-2.5 text-end font-medium">Amount</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">Status</th>
                  <th scope="col" className="px-4 py-2.5 text-end font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ag-border-subtle)] ag-tabular">
                {telemetry && telemetry.recentPayments.length > 0 ? (
                  telemetry.recentPayments.map((row) => {
                    const label = paymentStatusLabel(row.status);
                    const padY = density === "compact" ? "py-2" : "py-3.5";
                    return (
                      <tr key={row.id.toString()} className="hover:bg-[var(--ag-surface-recessed)]">
                        <td className={`px-4 ${padY} font-mono font-medium`}>#{row.id.toString()}</td>
                        <td className={`px-4 ${padY} font-mono`}>{row.handle}</td>
                        <td className={`px-4 ${padY}`}>{row.initiatedByAgent ? "AI Agent" : "Human"}</td>
                        <td className={`px-4 ${padY} font-mono text-[var(--ag-text-secondary)]`}>
                          {shortAddress(row.recipient)}
                        </td>
                        <td className={`px-4 ${padY} text-end font-semibold`}>
                          {formatTusd8(row.amount, dec)} tUSD8
                        </td>
                        <td className={`px-4 ${padY}`}>
                          <span className={`inline-flex rounded border px-2 py-0.5 text-[11px] font-semibold ${statusPillClass(label)}`}>
                            {label}
                          </span>
                        </td>
                        <td className={`px-4 ${padY} text-end`}>
                          {label === "PENDING" && walletAddress ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handlePaymentAction("cancel", row.id)}
                                className="rounded border border-[color-mix(in_oklch,var(--ag-amber)_45%,transparent)] px-2 py-1 text-[11px] font-medium text-[var(--ag-amber)]"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => void handlePaymentAction("release", row.id)}
                                className="rounded border border-[color-mix(in_oklch,var(--ag-green)_45%,transparent)] px-2 py-1 text-[11px] font-medium text-[var(--ag-green)]"
                              >
                                Release
                              </button>
                            </div>
                          ) : (
                            <span className="text-[var(--ag-text-muted)]">{row.invoiceRef}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-[var(--ag-text-muted)]">
                      {hasVault
                        ? "No guarded tUSD8 payments recorded yet on this vault."
                        : "Awaiting vault deployment on Aevum Testnet (44005). Connect or fund deployer to run live tUSD8 escrows."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <CommandPalette open={paletteOpen} onClose={closePalette} actions={paletteActions} />
    </div>
  );
}
