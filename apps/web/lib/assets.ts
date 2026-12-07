// Board rows → plain assets for the sphere (strings only, safe to send to the browser).
import type { Asset } from "@/components/AssetSphere";
import type { Board } from "./board";
import { usd } from "./fmt";

export function toAssets(b: Board | null): Asset[] {
  return (b?.rows ?? []).map((r) => ({
    address: r.address,
    symbol: r.symbol,
    name: r.name,
    image: r.image,
    verdict: r.verdict1k,
    cost10: usd(r.cost10Keeper),
    cost10Spot: usd(r.cost10Spot),
    maxSafe: usd(r.maxSafeKeeper),
    depth: usd(r.quoteDepthUsd),
    depthUsd: Math.round(r.quoteDepthUsd.toNumber()),
    createdAt: r.createdAt,
  }));
}
