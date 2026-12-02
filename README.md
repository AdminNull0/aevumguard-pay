# AevumGuard Pay

**Confirmation of Payee (CoP), Time-Locked Cancellable `tUSD8` Escrow, Scoped AI Agent Spend Cards & Fail-Closed AI Pre-Flight Screening on QDay Aevum Testnet (`Chain ID 44005`).**

- **Live Production Console (`admin.null0` Expo):** https://aevumguard-pay.expo.app
- **Live Fail-Closed AI Risk Worker (Cloudflare):** https://aevumguard-risk-worker.admin-null0.workers.dev
- **Source Repository (`AdminNull0` GitHub):** https://github.com/AdminNull0/aevumguard-pay

---

## Live QDay Aevum Testnet (`44005`) Verification

| Component | Verified On-Chain Value |
| :--- | :--- |
| **Network** | QDay Aevum Testnet · `Chain ID 44005` · RPC `https://rpc-test.qday.info` |
| **Official `tUSD8` (`6` decimals)** | [`0x456569838f1d43009A91ebA4263147Afd7233483`](https://explorer-test.qday.info/address/0x456569838f1d43009A91ebA4263147Afd7233483) |
| **`AevumGuardVault` (Live Contract)** | [`0xEAc397A9399CaA53475eB91f9FAE084F68EF9581`](https://explorer-test.qday.info/address/0xEAc397A9399CaA53475eB91f9FAE084F68EF9581) |
| **Vault Deploy Tx (`gasTierWei = 10000000`)** | [`0x3c8040ad46dc557d4a9d8bb23c0aaf3929e33bbf7d1b0b98dcb6fcff7842e399`](https://explorer-test.qday.info/tx/0x3c8040ad46dc557d4a9d8bb23c0aaf3929e33bbf7d1b0b98dcb6fcff7842e399) |

### End-to-End On-Chain Proof Transactions (`8/8` Receipts `status: 1`)
1. **Register Verified Payee (CoP):** [`0x760cd5239cac3cff50182f166916b5b9282190ee859052d1423b81724b1bcfd5`](https://explorer-test.qday.info/tx/0x760cd5239cac3cff50182f166916b5b9282190ee859052d1423b81724b1bcfd5) — binds `vendor.aevum` case-insensitively on-chain.
2. **Cancellable Escrow (`0.25 tUSD8`) + 1-Click Cancel Refund:**
   - Escrow Lock: [`0x8a918e46676c21c12dd496d47e1b8648c4200f271483f85f094df8ead0f53ff3`](https://explorer-test.qday.info/tx/0x8a918e46676c21c12dd496d47e1b8648c4200f271483f85f094df8ead0f53ff3)
   - Cancel Refund: [`0xf94bb13768609d801c4cfa8b653bc519c092396d88ca91607f94d022f432f7cf`](https://explorer-test.qday.info/tx/0xf94bb13768609d801c4cfa8b653bc519c092396d88ca91607f94d022f432f7cf) — `100%` (`0.25 tUSD8`) recovered inside window.
3. **Scoped AI Agent Policy (`0.40`/`0.60 tUSD8`) + `agentPay` (`0.30 tUSD8`):**
   - Policy Set: [`0xee98e03222c05ab69d09d443e4994ed00067afd1ee6eb575acafbbb25da07a1d`](https://explorer-test.qday.info/tx/0xee98e03222c05ab69d09d443e4994ed00067afd1ee6eb575acafbbb25da07a1d)
   - Agent Payment #2: [`0x5e00e079dff979da10d2ec195c3b9decc0e19d9a73401954c18904013d4946e8`](https://explorer-test.qday.info/tx/0x5e00e079dff979da10d2ec195c3b9decc0e19d9a73401954c18904013d4946e8)
4. **Verified Settlement (`0.30 tUSD8`) + Agent Kill-Switch Revoke:**
   - Release & Settle: [`0xff190a07eb97a93ff40c2f68b7d4f6da8598341590e0a7b42bb007d348fe3814`](https://explorer-test.qday.info/tx/0xff190a07eb97a93ff40c2f68b7d4f6da8598341590e0a7b42bb007d348fe3814)
   - Kill-Switch Revoke: [`0xd5fbc6498f02600adfda9de023c3c97ff497b4b0b49f571d84d35ed21abeb175`](https://explorer-test.qday.info/tx/0xd5fbc6498f02600adfda9de023c3c97ff497b4b0b49f571d84d35ed21abeb175)

---

## Architecture

1. **`contracts/` (`Solidity 0.8.28`, `evmVersion: paris`, Hardhat + Ethers v6)**
   - [`AevumGuardVault.sol`](./contracts/contracts/AevumGuardVault.sol): Enforces Confirmation-of-Payee handle binding (`keccak256(lowercase(handle))`), time-locked cancellable `tUSD8` escrow (`SafeERC20`, strictly `6` decimals), scoped AI agent per-tx + rolling 24h daily limits + instant human kill-switch, bounded view pagination (`<= 50`), and optional EIP-3009 `transferWithAuthorization` hook.
2. **`worker/` (Cloudflare Zero-Trust AI Pre-Flight Risk BFF)**
   - [`src/index.ts`](./worker/src/index.ts): Fail-closed pre-flight risk screener (`/api/health`, `/api/risk-check`) enforcing strict `Origin` allowlists (`403`), fixed-window IP rate limits (`429`), schema validation (`400`), fail-closed `503` when credentials or upstream fail, and deterministic `HIGH`-risk override whenever `copMatched === false`.
3. **`web/` (Vite 6 + React 19 + TypeScript + Tailwind v4 + `viem`)**
   - Swiss-industrial treasury console featuring DTCG OKLCH design tokens, `⌘K` / `Ctrl+K` command palette, wallet-free 4-step live proof explorer, Confirmation-of-Payee handle resolver, cancellable escrow & instant refund workbench, AI agent policy manager, and live AI Risk Pre-Flight panel.

---

## Local Verification & Reproducible Commands

```bash
# Install dependencies across all 3 workspaces
npm run install:all

# Run smart contract tests (6 passing) + Cloudflare Worker tests (4 passing)
npm test

# Build production web console
npm run build
```

## Security & No-Mock Guarantees

- **Zero runtime mocks:** All network metrics, `tUSD8` supply (`6` decimals), payment state, and AI advisories come from live Aevum RPC (`https://rpc-test.qday.info`) and the fail-closed Cloudflare Worker.
- **No secrets in source or browser storage:** Private keys reside strictly in gitignored `.env` files for deployment scripts; Worker secrets live in Cloudflare Runtime Secrets; the browser uses no token localStorage.
