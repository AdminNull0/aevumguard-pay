import fs from "node:fs";
import path from "node:path";
import { Contract, JsonRpcProvider, Wallet, formatUnits, keccak256, parseUnits, toUtf8Bytes } from "ethers";
import dotenv from "dotenv";

const ROOT = path.resolve(import.meta.dirname, "..");
dotenv.config({ path: path.join(ROOT, ".env") });

const DEPLOY_FILE = path.join(ROOT, "deployments/aevum-testnet.json");
const WEB_DEPLOY_FILE = path.resolve(ROOT, "../web/public/deployments/aevum-testnet.json");

async function main() {
  const manifest = JSON.parse(fs.readFileSync(DEPLOY_FILE, "utf-8"));
  const PK = process.env.DEPLOYER_PRIVATE_KEY?.trim();
  if (!PK) throw new Error("Missing DEPLOYER_PRIVATE_KEY");

  const prio = BigInt(manifest.gasTierWei || "50000000");
  const maxFee = prio + 1_000_000n;
  const txOpts = { maxFeePerGas: maxFee, maxPriorityFeePerGas: prio };

  const provider = new JsonRpcProvider(manifest.chain.rpcUrl, 44005);
  const treasury = new Wallet(PK, provider);
  const vendor = Wallet.createRandom().connect(provider);
  const agent = Wallet.createRandom().connect(provider);

  const tusd8 = new Contract(
    manifest.contracts.tusd8,
    [
      "function balanceOf(address) view returns (uint256)",
      "function approve(address,uint256) returns (bool)",
      "function transfer(address,uint256) returns (bool)",
    ],
    treasury
  );
  const vaultArt = JSON.parse(
    fs.readFileSync(path.join(ROOT, "artifacts/contracts/AevumGuardVault.sol/AevumGuardVault.json"), "utf-8")
  );
  const vault = new Contract(manifest.contracts.vault, vaultArt.abi, treasury);

  const u = (n) => parseUnits(String(n), 6);
  const usd8Bal = await tusd8.balanceOf(treasury.address);
  if (usd8Bal < u("0.60")) {
    throw new Error(`Treasury ${treasury.address} needs at least 0.60 tUSD8 on Aevum 44005 (has ${formatUnits(usd8Bal, 6)}).`);
  }

  // Fund temporary vendor & agent gas dynamically from working EIP-1559 tier
  const vendorGas = maxFee * 260_000n;
  const agentGas = maxFee * 360_000n;
  await (await treasury.sendTransaction({ to: vendor.address, value: vendorGas, ...txOpts })).wait();
  await (await treasury.sendTransaction({ to: agent.address, value: agentGas, ...txOpts })).wait();

  const proofs = [];

  // Step 1: Register real CoP Payee handle (vendor.aevum)
  const metaHash = keccak256(toUtf8Bytes("AevumCloud Services · KYB Verified"));
  const txReg = await vault.connect(vendor).registerPayee("vendor.aevum", metaHash, txOpts);
  await txReg.wait();
  proofs.push({ step: 1, label: "Register Verified Payee (CoP)", txHash: txReg.hash, detail: "vendor.aevum bound on-chain" });

  // Step 2: Approve & Escrow 0.25 tUSD8 with 120s cancel window, then 1-click cancel & recover 100%
  await (await tusd8.approve(manifest.contracts.vault, u("1"), txOpts)).wait();
  const txEscrow = await vault.createGuardedPayment("vendor.aevum", vendor.address, u("0.25"), 120, "INV-COP-101", txOpts);
  const rEscrow = await txEscrow.wait();
  const payId1 = rEscrow.logs
    .map((l) => { try { return vault.interface.parseLog(l); } catch { return null; } })
    .find((p) => p?.name === "PaymentEscrowed")?.args?.paymentId;

  const txCancel = await vault.cancelPayment(payId1, txOpts);
  await txCancel.wait();
  proofs.push({ step: 2, label: "Cancellable Escrow + 1-Click Refund", txHash: txCancel.hash, escrowTxHash: txEscrow.hash, detail: `Payment #${payId1} cancelled; 0.25 tUSD8 recovered` });

  // Step 3: Fund treasury (0.60 tUSD8) & configure Scoped AI Agent Card, execute 0.30 tUSD8 agentPay
  await (await vault.depositTreasury(u("0.60"), txOpts)).wait();
  const txPolicy = await vault.configureAgentPolicy(agent.address, "erc8004:aevum:agent-alpha", u("0.40"), u("0.60"), 120, true, true, txOpts);
  await txPolicy.wait();
  const txAgentPay = await vault.connect(agent).agentPay(treasury.address, "vendor.aevum", vendor.address, u("0.30"), "AI-INVOICE-202", txOpts);
  const rAgent = await txAgentPay.wait();
  const payId2 = rAgent.logs
    .map((l) => { try { return vault.interface.parseLog(l); } catch { return null; } })
    .find((p) => p?.name === "PaymentEscrowed")?.args?.paymentId;
  proofs.push({ step: 3, label: "Scoped AI Agent Payment", txHash: txAgentPay.hash, policyTxHash: txPolicy.hash, detail: `Agent escrowed 0.30 tUSD8 as Payment #${payId2}` });

  // Step 4: Settle verified Payment #2 to vendor & revoke agent card kill-switch
  const txSettle = await vault.releaseNow(payId2, txOpts);
  await txSettle.wait();
  const txRevoke = await vault.revokeAgent(agent.address, txOpts);
  await txRevoke.wait();
  proofs.push({ step: 4, label: "Verified Settlement + Agent Kill-Switch", txHash: txSettle.hash, revokeTxHash: txRevoke.hash, detail: `Vendor settled 0.30 tUSD8; agent card revoked` });

  manifest.proofs = proofs;
  manifest.provedAt = new Date().toISOString();
  fs.writeFileSync(DEPLOY_FILE, JSON.stringify(manifest, null, 2));
  fs.writeFileSync(WEB_DEPLOY_FILE, JSON.stringify(manifest, null, 2));
  console.log("Recorded 4 live Aevum 44005 proofs ->", DEPLOY_FILE);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
