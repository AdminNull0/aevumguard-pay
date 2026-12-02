import fs from "node:fs";
import path from "node:path";
import { Wallet, JsonRpcProvider, Contract, formatEther, formatUnits } from "ethers";
import dotenv from "dotenv";

const ENV_PATH = path.resolve(import.meta.dirname, "../.env");
const RPC_URL = "https://rpc-test.qday.info";
const TUSD8_ADDR = "0x456569838f1d43009A91ebA4263147Afd7233483";

if (fs.existsSync(ENV_PATH)) {
  dotenv.config({ path: ENV_PATH });
}

let pk = process.env.DEPLOYER_PRIVATE_KEY?.trim();
let addr;

if (!pk) {
  const wallet = Wallet.createRandom();
  pk = wallet.privateKey;
  addr = wallet.address;
  const content = [
    `AEVUM_RPC_URL=${RPC_URL}`,
    `TUSD8_ADDRESS=${TUSD8_ADDR}`,
    `DEPLOYER_PRIVATE_KEY=${pk}`,
    "",
  ].join("\n");
  fs.writeFileSync(ENV_PATH, content, { encoding: "utf-8", mode: 0o600 });
  console.log("Generated new gitignored throwaway Aevum deployer in contracts/.env");
} else {
  addr = new Wallet(pk).address;
}

const provider = new JsonRpcProvider(RPC_URL, 44005);
const tusd8 = new Contract(
  TUSD8_ADDR,
  ["function balanceOf(address) view returns (uint256)", "function decimals() view returns (uint8)"],
  provider
);

const [block, bal, usd8Balance, dec] = await Promise.all([
  provider.getBlockNumber(),
  provider.getBalance(addr),
  tusd8.balanceOf(addr),
  tusd8.decimals(),
]);

console.log(`Aevum Block: #${block}`);
console.log(`Deployer Public Address: ${addr}`);
console.log(`tQDAY Gas Balance: ${formatEther(bal)} tQDAY`);
console.log(`tUSD8 Balance: ${formatUnits(usd8Balance, dec)} tUSD8`);
