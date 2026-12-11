import { mkdir, writeFile } from "node:fs/promises";

const pool = process.argv[2];
if (!pool || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(pool)) throw new Error("Pass a Solana pool address.");
const key = process.env.COINGECKO_API_KEY;
if (!key) throw new Error("Set COINGECKO_API_KEY in the environment.");
const endpoint = `https://pro-api.coingecko.com/api/v3/onchain/networks/solana/pools/${pool}/trades`;
const response = await fetch(endpoint, { headers: { "x-cg-pro-api-key": key }, redirect: "error" });
if (!response.ok) throw new Error(`CoinGecko HTTP ${response.status}`);
const body = await response.text();
if (body.includes(key) || !Array.isArray(JSON.parse(body)?.data)) throw new Error("Unexpected response.");
const dir = new URL("../fixtures/coingecko/", import.meta.url);
await mkdir(dir, { recursive: true });
await writeFile(new URL(`trades-${pool}.json`, dir), body, { flag: "wx" });
