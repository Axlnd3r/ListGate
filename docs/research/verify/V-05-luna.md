# V-05: Percolator keeper facts

**Owner:** Luna

**Source snapshot read:** 2026-12-04 UTC

## Question

What are the keeper's median window, sample cadence, circuit-breaker parameters, the engine's mark clamp in basis points per slot, and the `MIN_POOL_LIQUIDITY_USD` floor?

## Answer

The current `percolator-oracle-keeper` entrypoint is `src/cross-cluster.ts` (`package.json` `start` script). At the source snapshot below, it defaults to a 7,000 ms push cycle and a per-pool median over a 180,000 ms trailing window. The smoother also requires at least 3 samples spanning 150,000 ms before publishing. The file's introductory comment still describes a 90-second window and about 12 samples; that comment is stale relative to `DEFAULT_WINDOW_MS = 180_000`.

The live cross-cluster circuit breaker defaults to rejecting an individual move over 10%, and requires 3 consecutive trips around a consistent new level before it accepts/re-baselines. Its shared implementation also limits all published movement to 30% relative to marks in force over the trailing one-hour window, including sub-threshold steps. The cumulative rate is computed as three times the per-move threshold by default.

There is no single engine clamp for every market. `percolator-launch` derives `maxPriceMoveBpsPerSlot` from maintenance margin: the tested table ranges from 4 bps/slot at 500 bps maintenance margin (10x) to 15 bps/slot at 2,000 bps maintenance margin (2.5x), with intermediate rows in the source excerpt below. Therefore the keeper's smoother comment about 4 bps/slot describes a 10x market configuration, not a universal engine setting.

In the keeper, an unset `MIN_POOL_LIQUIDITY_USD` parses to zero and disables the floor. When enabled, the keeper applies it to PumpSwap quote-side USD depth; the source says other DEX types do not expose reserves for this check. The launcher app defaults its own floor to `$1000` and says it mirrors the live keeper setting, but the runtime Railway environment is not in these source repositories. The actual deployed keeper value is **UNVERIFIED**. Do not treat the app default or source comment as proof of the runtime environment.

## Exact source excerpts

From keeper commit `3537cf0645092768e5f160a804957efb874f6b3f`:

```ts
const DEFAULT_WINDOW_MS = 180_000;
const DEFAULT_MIN_SAMPLES = 3;
const DEFAULT_MIN_SPAN_FRACTION = 5 / 6;
const CC_INTERVAL_MS = parseInt(process.env.CC_INTERVAL_MS ?? "7000", 10);
```

The 5/6 span requirement gives 150,000 ms at the default window. The cycle/window constants imply about 26 cycle intervals per window (180,000 ÷ 7,000); this is a calculation from those source constants.

```ts
const CROSS_CLUSTER_MAX_MOVE_PCT = parseCrossClusterPositiveNumberEnv(
  "CROSS_CLUSTER_MAX_MOVE_PCT",
  10,
  100,
);
const CROSS_CLUSTER_CIRCUIT_BREAKER_CONFIRM_TRIPS = parseCrossClusterPositiveIntegerEnv(
  "CROSS_CLUSTER_CIRCUIT_BREAKER_CONFIRM_TRIPS",
  3,
);
```

And the shared breaker defaults:

```ts
const DEFAULT_DRIFT_WINDOW_MS = 3_600_000;
const maxCumulative = cfg.maxCumulativeMovePct ?? cfg.maxMovePct * 3;
```

From launcher commit `806c3bc3c4f188c964f1fe3441697adab673dbe1`:

```ts
const MAX_PRICE_MOVE_BY_MARGIN = [
  { maintenanceBps: 500, maxPriceMove: 4 },
  { maintenanceBps: 600, maxPriceMove: 5 },
  { maintenanceBps: 750, maxPriceMove: 6 },
  { maintenanceBps: 1000, maxPriceMove: 8 },
  { maintenanceBps: 1250, maxPriceMove: 10 },
  { maintenanceBps: 1500, maxPriceMove: 12 },
  { maintenanceBps: 2000, maxPriceMove: 15 },
];
```

The keeper floor parses an unset environment value as `0n`; the launcher constant is `DEFAULT_MIN_POOL_LIQUIDITY_USD = "1000"`.

## Sources

Both repositories were shallow-cloned from their default branch on 2026-12-04 UTC. The commit hashes and commit dates are:

- `dcccrypto/percolator-oracle-keeper`: `3537cf0645092768e5f160a804957efb874f6b3f`, commit date `2026-11-21T04:45:11Z`.
- `dcccrypto/percolator-launch`: `806c3bc3c4f188c964f1fe3441697adab673dbe1`, commit date `2026-11-23T18:20:09Z`.

Keeper files at that pinned commit:

- [Entrypoint and 7-second interval](https://github.com/dcccrypto/percolator-oracle-keeper/blob/3537cf0645092768e5f160a804957efb874f6b3f/src/cross-cluster.ts) — `CC_INTERVAL_MS`, live entrypoint, and boot message for whether the floor is enabled.
- [Median smoother](https://github.com/dcccrypto/percolator-oracle-keeper/blob/3537cf0645092768e5f160a804957efb874f6b3f/src/cross-cluster/mark-smoother.ts) — actual window, minimum sample/span requirements, and the stale 90-second comment.
- [Breaker configuration at the keeper call site](https://github.com/dcccrypto/percolator-oracle-keeper/blob/3537cf0645092768e5f160a804957efb874f6b3f/src/cross-cluster/keeper-loop.ts) — 10%/3-trip defaults and application to smoothed prices.
- [Shared circuit breaker](https://github.com/dcccrypto/percolator-oracle-keeper/blob/3537cf0645092768e5f160a804957efb874f6b3f/src/circuit-breaker.ts) — one-hour default drift window, cumulative bound, and confirmation behavior.
- [Keeper pool reader](https://github.com/dcccrypto/percolator-oracle-keeper/blob/3537cf0645092768e5f160a804957efb874f6b3f/src/cross-cluster/price-reader.ts) — `MIN_POOL_LIQUIDITY_USD` parsing and PumpSwap-only floor application.
- [Keeper package entrypoint](https://github.com/dcccrypto/percolator-oracle-keeper/blob/3537cf0645092768e5f160a804957efb874f6b3f/package.json) — confirms `npm start` runs `src/cross-cluster.ts`.

Launcher files at that pinned commit:

- [Market parameter derivation](https://github.com/dcccrypto/percolator-launch/blob/806c3bc3c4f188c964f1fe3441697adab673dbe1/app/lib/market-params.ts) — per-market clamp table and derivation from maintenance margin.
- [Engine clamp behavior](https://github.com/dcccrypto/percolator-launch/blob/806c3bc3c4f188c964f1fe3441697adab673dbe1/app/lib/initial-price.ts) — `max_price_move_bps_per_slot × dt_slots / 10,000` step bound and trackable-price calculation.
- [Launcher liquidity floor](https://github.com/dcccrypto/percolator-launch/blob/806c3bc3c4f188c964f1fe3441697adab673dbe1/app/lib/pool-liquidity.ts) — `$1000` app default and the note that the keeper default is off.
