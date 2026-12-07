// Records the seven accounts a PumpSwap read needs, from ONE getMultipleAccounts call (PLAN Task 5).
// Read-only. Usage: MAINNET_RPC_URL=... node scripts/record-pumpswap-fixture.mjs <pool> [<pool> ...]
// The RPC URL is read from the environment and never written to the fixture.
import { Connection, PublicKey } from "@solana/web3.js";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const GLOBAL_CONFIG = "ADyA8hdefvWN2dbGGWFotbzWxrAvLW83WG6QCVXvJKqw";
const FEE_CONFIG = "5PHirr8joyTMp9JMm6nW7hNDVyEYdkzDqazxPD7RaTjx";
const url = process.env.MAINNET_RPC_URL || "https://api.mainnet-beta.solana.com";
const conn = new Connection(url, "confirmed");
const pk = (b, o) => new PublicKey(b.subarray(o, o + 32)).toBase58();
const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "fixtures", "pumpswap");

for (const address of process.argv.slice(2)) {
  const first = await conn.getAccountInfo(new PublicKey(address), "confirmed");
  const d = Buffer.from(first.data);
  const keys = [address, pk(d, 139), pk(d, 171), pk(d, 43), pk(d, 75), GLOBAL_CONFIG, FEE_CONFIG];
  const res = await conn.getMultipleAccountsInfoAndContext(keys.map((k) => new PublicKey(k)), "confirmed");
  const names = ["pool", "baseVault", "quoteVault", "baseMint", "quoteMint", "globalConfig", "feeConfig"];
  const fx = { address, slot: res.context.slot, at: new Date().toISOString(), source: "mainnet getMultipleAccounts (read-only)", accounts: {} };
  res.value.forEach((a, i) => {
    fx.accounts[names[i]] = a ? { pubkey: keys[i], owner: a.owner.toBase58(), data: Buffer.from(a.data).toString("base64") } : null;
  });
  const pool = Buffer.from(res.value[0].data);
  const lo = pool.readBigUInt64LE(245), hi = pool.readBigInt64LE(253);
  const v = lo + (hi << 64n);
  const base = Buffer.from(res.value[1].data).readBigUInt64LE(64);
  const quote = Buffer.from(res.value[2].data).readBigUInt64LE(64);
  console.log(JSON.stringify({ address, slot: fx.slot, baseRaw: base.toString(), quoteVaultRaw: quote.toString(), virtualQuote: v.toString(), effectiveQuoteRaw: (quote + v).toString(),
    baseDecimals: Buffer.from(res.value[3].data).readUInt8(44), quoteDecimals: Buffer.from(res.value[4].data).readUInt8(44) }));
  writeFileSync(join(outDir, `${address}.json`), JSON.stringify(fx, null, 2) + "\n");
}
