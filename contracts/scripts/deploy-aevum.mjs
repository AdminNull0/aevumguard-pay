import fs from "node:fs";
import path from "node:path";
import { Contract, ContractFactory, JsonRpcProvider, Wallet, formatEther, formatUnits } from "ethers";
import dotenv from "dotenv";

const ROOT = path.resolve(import.meta.dirname, "..");
dotenv.config({ path: path.join(ROOT, ".env") });

const RPC_URL = process.env.AEVUM_RPC_URL || "https://rpc-test.qday.info";
const TUSD8_ADDR = process.env.TUSD8_ADDRESS || "0x456569838f1d43009A91ebA4263147Afd7233483";
const PK = process.env.DEPLOYER_PRIVATE_KEY?.trim();

if (!PK) {
  throw new Error("Missing DEPLOYER_PRIVATE_KEY in contracts/.env — run `npm run gen:deployer` first.");
}

const FEE_LADDER_WEI = [
  10_000_000n,
  25_000_000n,
  50_000_000n,
  100_000_000n,
  150_000_000n,
  200_000_000n,
  250_000_000n,
];

function isFeeError(err) {
  const msg = String(err?.shortMessage || err?.message || "").toLowerCase();
  return msg.includes("underpriced") || msg.includes("fee too low") || msg.includes("gas price") || msg.includes("maxfeepergas");
}

async function deployWithAdaptiveFee(factory, tusd8Addr, signer, balance) {
  const deployTxReq = await factory.getDeployTransaction(tusd8Addr);
  const estGas = await signer.provider.estimateGas({ ...deployTxReq, from: signer.address });
  const paddedGas = (estGas * 108n) / 100n;
  console.log(`Estimated deploy gas: ${estGas.toString()} (padded ${paddedGas.toString()})`);

  let lastErr;
  for (const prio of FEE_LADDER_WEI) {
    const maxFeePerGas = prio + 1_000_000n;
    const maxCost = paddedGas * maxFeePerGas;
    if (maxCost >= balance) {
      throw new Error(
        `Insufficient tQDAY balance (${formatEther(balance)}) for fee tier ${prio.toString()} wei ` +
          `(requires ~${formatEther(maxCost)} tQDAY for ${paddedGas.toString()} gas). ` +
          (lastErr ? `Last RPC error: ${lastErr}` : "")
      );
    }

    console.log(`Trying deploy at priorityFee=${prio.toString()} wei, maxFee=${maxFeePerGas.toString()} wei (est cost ${formatEther(maxCost)} tQDAY)...`);
    try {
      const vault = await factory.deploy(tusd8Addr, {
        gasLimit: paddedGas,
        maxFeePerGas,
        maxPriorityFeePerGas: prio,
      });
      const deployTx = vault.deploymentTransaction();
      await vault.waitForDeployment();
      return { vault, deployTx, gasTierWei: prio };
    } catch (err) {
      lastErr = err?.shortMessage || err?.message || String(err);
      console.warn(`Tier ${prio.toString()} wei rejected: ${lastErr}`);
      if (!isFeeError(err)) {
        throw err;
      }
    }
  }
  throw new Error(`All adaptive fee tiers rejected by RPC. Last error: ${lastErr}`);
}

async function main() {
  const provider = new JsonRpcProvider(RPC_URL, 44005);
  const wallet = new Wallet(PK, provider);
  const bal = await provider.getBalance(wallet.address);
  if (bal === 0n) {
    throw new Error(`Deployer ${wallet.address} has 0 tQDAY on Aevum 44005. Fund it at https://faucet.qday.info/en first.`);
  }

  const tusd8 = new Contract(
    TUSD8_ADDR,
    ["function decimals() view returns (uint8)", "function balanceOf(address) view returns (uint256)"],
    provider
  );
  const dec = Number(await tusd8.decimals());
  if (dec !== 6) {
    throw new Error(`Unexpected tUSD8 decimals ${dec} at ${TUSD8_ADDR}; expected 6.`);
  }
  const usd8Balance = await tusd8.balanceOf(wallet.address);
  console.log(`Deployer ${wallet.address} | ${formatEther(bal)} tQDAY | ${formatUnits(usd8Balance, dec)} tUSD8`);

  const artifact = JSON.parse(
    fs.readFileSync(path.join(ROOT, "artifacts/contracts/AevumGuardVault.sol/AevumGuardVault.json"), "utf-8")
  );
  const factory = new ContractFactory(artifact.abi, artifact.bytecode, wallet);
  const { vault, deployTx, gasTierWei } = await deployWithAdaptiveFee(factory, TUSD8_ADDR, wallet, bal);
  const vaultAddr = await vault.getAddress();

  console.log(`AevumGuardVault deployed at ${vaultAddr} (tx: ${deployTx.hash}, gasTierWei=${gasTierWei.toString()})`);

  const manifest = {
    mode: "testnet",
    deployedAt: new Date().toISOString(),
    gasTierWei: gasTierWei.toString(),
    chain: {
      chainId: 44005,
      name: "QDay Aevum Testnet",
      rpcUrl: RPC_URL,
      explorerUrl: "https://explorer-test.qday.info",
      faucetUrl: "https://faucet.qday.info/en",
      nativeSymbol: "tQDAY",
    },
    contracts: {
      tusd8: TUSD8_ADDR,
      tusd8Decimals: dec,
      vault: vaultAddr,
      deployTxHash: deployTx.hash,
    },
    proofs: [],
  };

  fs.mkdirSync(path.join(ROOT, "deployments"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "deployments/aevum-testnet.json"), JSON.stringify(manifest, null, 2));
  const webDeployDir = path.resolve(ROOT, "../web/public/deployments");
  fs.mkdirSync(webDeployDir, { recursive: true });
  fs.writeFileSync(path.join(webDeployDir, "aevum-testnet.json"), JSON.stringify(manifest, null, 2));
  console.log("Wrote deployments/aevum-testnet.json and web/public/deployments/aevum-testnet.json");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
