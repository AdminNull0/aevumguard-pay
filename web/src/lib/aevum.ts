import { createPublicClient, defineChain, formatUnits, http, type Address } from "viem";

export const AEVUM_CHAIN = defineChain({
  id: 44005,
  name: "QDay Aevum Testnet",
  nativeCurrency: { name: "tQDAY", symbol: "tQDAY", decimals: 18 },
  rpcUrls: {
    default: { http: ["https://rpc-test.qday.info"] },
  },
  blockExplorers: {
    default: { name: "Aevum Explorer", url: "https://explorer-test.qday.info" },
  },
  testnet: true,
});

export interface ProofItem {
  step: number;
  label: string;
  txHash: string;
  escrowTxHash?: string;
  policyTxHash?: string;
  revokeTxHash?: string;
  detail: string;
}

export interface AevumManifest {
  mode: "testnet";
  deployedAt: string;
  chain: {
    chainId: number;
    name: string;
    rpcUrl: string;
    explorerUrl: string;
    faucetUrl: string;
    nativeSymbol: string;
  };
  contracts: {
    tusd8: string;
    tusd8Decimals: number;
    vault: string;
    deployTxHash: string;
  };
  proofs: ProofItem[];
}

export const FALLBACK_MANIFEST: AevumManifest = {
  mode: "testnet",
  deployedAt: "",
  chain: {
    chainId: 44005,
    name: "QDay Aevum Testnet",
    rpcUrl: "https://rpc-test.qday.info",
    explorerUrl: "https://explorer-test.qday.info",
    faucetUrl: "https://faucet.qday.info/en",
    nativeSymbol: "tQDAY",
  },
  contracts: {
    tusd8: "0x456569838f1d43009A91ebA4263147Afd7233483",
    tusd8Decimals: 6,
    vault: "",
    deployTxHash: "",
  },
  proofs: [],
};

export const TUSD8_ABI = [
  { type: "function", name: "decimals", inputs: [], outputs: [{ type: "uint8" }], stateMutability: "view" },
  { type: "function", name: "totalSupply", inputs: [], outputs: [{ type: "uint256" }], stateMutability: "view" },
  {
    type: "function",
    name: "balanceOf",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "approve",
    inputs: [
      { name: "spender", type: "address" },
      { name: "value", type: "uint256" },
    ],
    outputs: [{ type: "bool" }],
    stateMutability: "nonpayable",
  },
] as const;

export const VAULT_ABI = [
  {
    type: "function",
    name: "registerPayee",
    inputs: [
      { name: "handle", type: "string" },
      { name: "metadataHash", type: "bytes32" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "verifyPayee",
    inputs: [
      { name: "handle", type: "string" },
      { name: "expectedPayee", type: "address" },
    ],
    outputs: [
      { name: "matched", type: "bool" },
      { name: "registered", type: "bool" },
      { name: "registeredAddress", type: "address" },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "createGuardedPayment",
    inputs: [
      { name: "handle", type: "string" },
      { name: "expectedPayee", type: "address" },
      { name: "amount", type: "uint256" },
      { name: "cancelWindowSeconds", type: "uint64" },
      { name: "invoiceRef", type: "string" },
    ],
    outputs: [{ type: "uint64" }],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "cancelPayment",
    inputs: [{ name: "paymentId", type: "uint64" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "releaseNow",
    inputs: [{ name: "paymentId", type: "uint64" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "settlePayment",
    inputs: [{ name: "paymentId", type: "uint64" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "depositTreasury",
    inputs: [{ name: "amount", type: "uint256" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "withdrawTreasury",
    inputs: [{ name: "amount", type: "uint256" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "treasuryBalances",
    inputs: [{ name: "treasury", type: "address" }],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "configureAgentPolicy",
    inputs: [
      { name: "agent", type: "address" },
      { name: "agentDid", type: "string" },
      { name: "maxPerTx", type: "uint256" },
      { name: "dailyLimit", type: "uint256" },
      { name: "defaultCancelWindow", type: "uint64" },
      { name: "requireCoP", type: "bool" },
      { name: "active", type: "bool" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "revokeAgent",
    inputs: [{ name: "agent", type: "address" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "getProtocolStats",
    inputs: [],
    outputs: [
      {
        type: "tuple",
        components: [
          { name: "totalPayments", type: "uint64" },
          { name: "totalSettledCount", type: "uint64" },
          { name: "totalCancelledCount", type: "uint64" },
          { name: "totalAgentPayments", type: "uint64" },
          { name: "registeredPayeeCount", type: "uint64" },
          { name: "totalSettledVolume", type: "uint256" },
          { name: "totalProtectedVolume", type: "uint256" },
        ],
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getRecentPayments",
    inputs: [{ name: "limit", type: "uint256" }],
    outputs: [
      {
        type: "tuple[]",
        components: [
          { name: "id", type: "uint64" },
          { name: "payer", type: "address" },
          { name: "recipient", type: "address" },
          { name: "handleHash", type: "bytes32" },
          { name: "handle", type: "string" },
          { name: "amount", type: "uint256" },
          { name: "createdAt", type: "uint64" },
          { name: "cancelUntil", type: "uint64" },
          { name: "status", type: "uint8" },
          { name: "initiatedByAgent", type: "bool" },
          { name: "agent", type: "address" },
          { name: "invoiceRef", type: "string" },
        ],
      },
    ],
    stateMutability: "view",
  },
] as const;

export interface GuardedPaymentView {
  id: bigint;
  payer: Address;
  recipient: Address;
  handle: string;
  amount: bigint;
  createdAt: bigint;
  cancelUntil: bigint;
  status: number;
  initiatedByAgent: boolean;
  agent: Address;
  invoiceRef: string;
}

export interface LiveAevumTelemetry {
  manifest: AevumManifest;
  rpcOnline: boolean;
  blockNumber: bigint | null;
  rttMs: number | null;
  tusd8Supply: bigint | null;
  walletTusd8: bigint | null;
  walletTreasury: bigint | null;
  stats: {
    totalPayments: bigint;
    totalSettledCount: bigint;
    totalCancelledCount: bigint;
    totalAgentPayments: bigint;
    registeredPayeeCount: bigint;
    totalSettledVolume: bigint;
    totalProtectedVolume: bigint;
  } | null;
  recentPayments: GuardedPaymentView[];
  fetchedAtIso: string;
}

export function isValidAddress(val: string): val is Address {
  return /^0x[0-9a-fA-F]{40}$/.test(val);
}

export function shortAddress(addr: string): string {
  if (!addr || addr.length < 10) return addr || "—";
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

export function formatTusd8(raw: bigint, decimals = 6): string {
  return Number(formatUnits(raw, decimals)).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function paymentStatusLabel(status: number): "PENDING" | "SETTLED" | "CANCELLED" {
  if (status === 1) return "SETTLED";
  if (status === 2) return "CANCELLED";
  return "PENDING";
}

export async function loadManifest(): Promise<AevumManifest> {
  try {
    const res = await fetch("./deployments/aevum-testnet.json", { cache: "no-store" });
    if (res.ok) return (await res.json()) as AevumManifest;
  } catch {
    // Fall through to verified static base manifest
  }
  return FALLBACK_MANIFEST;
}

export async function fetchAevumTelemetry(walletAddress: Address | null): Promise<LiveAevumTelemetry> {
  const manifest = await loadManifest();
  const client = createPublicClient({
    chain: AEVUM_CHAIN,
    transport: http(manifest.chain.rpcUrl, { timeout: 10_000 }),
  });

  const t0 = performance.now();
  let blockNumber: bigint | null = null;
  let rttMs: number | null = null;
  let rpcOnline = false;
  let tusd8Supply: bigint | null = null;
  let walletTusd8: bigint | null = null;
  let walletTreasury: bigint | null = null;
  let stats: LiveAevumTelemetry["stats"] = null;
  let recentPayments: GuardedPaymentView[] = [];

  try {
    blockNumber = await client.getBlockNumber();
    rttMs = Math.round(performance.now() - t0);
    rpcOnline = true;
  } catch {
    rpcOnline = false;
  }

  if (rpcOnline && isValidAddress(manifest.contracts.tusd8)) {
    const tusdAddr = manifest.contracts.tusd8;
    try {
      tusd8Supply = await client.readContract({
        address: tusdAddr,
        abi: TUSD8_ABI,
        functionName: "totalSupply",
      });
    } catch {
      tusd8Supply = null;
    }

    if (walletAddress) {
      try {
        walletTusd8 = await client.readContract({
          address: tusdAddr,
          abi: TUSD8_ABI,
          functionName: "balanceOf",
          args: [walletAddress],
        });
      } catch {
        walletTusd8 = null;
      }
    }
  }

  if (rpcOnline && isValidAddress(manifest.contracts.vault)) {
    const vaultAddr = manifest.contracts.vault;
    try {
      const [rawStats, rawRecent] = await Promise.all([
        client.readContract({
          address: vaultAddr,
          abi: VAULT_ABI,
          functionName: "getProtocolStats",
        }),
        client.readContract({
          address: vaultAddr,
          abi: VAULT_ABI,
          functionName: "getRecentPayments",
          args: [25n],
        }),
      ]);
      stats = rawStats;
      recentPayments = rawRecent.map((item) => ({
        id: item.id,
        payer: item.payer,
        recipient: item.recipient,
        handle: item.handle,
        amount: item.amount,
        createdAt: item.createdAt,
        cancelUntil: item.cancelUntil,
        status: item.status,
        initiatedByAgent: item.initiatedByAgent,
        agent: item.agent,
        invoiceRef: item.invoiceRef,
      }));
    } catch {
      stats = null;
      recentPayments = [];
    }

    if (walletAddress) {
      try {
        walletTreasury = await client.readContract({
          address: vaultAddr,
          abi: VAULT_ABI,
          functionName: "treasuryBalances",
          args: [walletAddress],
        });
      } catch {
        walletTreasury = null;
      }
    }
  }

  return {
    manifest,
    rpcOnline,
    blockNumber,
    rttMs,
    tusd8Supply,
    walletTusd8,
    walletTreasury,
    stats,
    recentPayments,
    fetchedAtIso: new Date().toISOString(),
  };
}
