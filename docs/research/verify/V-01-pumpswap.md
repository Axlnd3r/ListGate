# V-01: PumpSwap facts — pool/vault layout, reserves and fee rule

**Date (UTC):** 2026-12-04
**Worker:** DeepSeek V4.1 Flash
**Card:** V-01 (PLAN "Verify cards" row: PumpSwap pool and vault layout; how reserves are read; fee rule mapped to `FeeModel`; where fee values live on-chain)
**Branch:** `w/deepseek/V-01` (from `origin/main` at `10f54b56cd1d38b118dd4ba6291390a8ef166ae7`)
**Method:** read-only mainnet RPC (`getAccountInfo`, `getMultipleAccounts`, `getSignaturesForAddress`, `getTransaction`). No transaction was signed or sent. Program facts are pinned to the official docs commit `e244b35ba70864c029411e81ed1bbd4dee4d2926` (2026-11-27) and the official SDK `@pump-fun/pump-swap-sdk@2.2.0` (published 2026-10-19). All account values below were read in one `getMultipleAccounts` call at **slot `477301612`** unless another slot is named.

## Question

For the PumpSwap reader in Task 5:

1. What is the pool account layout and the vault layout?
2. How are reserves read — which balances, and what (if anything) must be subtracted?
3. What is the fee rule, mapped to the plan's `FeeModel { side, lpBps, otherBps }`, including creator fees?
4. Where do the fee values live on-chain?

## Answer in short

- The PumpSwap program is `pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA` on mainnet and devnet. A pool is an Anchor account with an 8-byte discriminator and Borsh fields; the current struct ends at byte 287. The live account is 300 bytes; the 13 bytes past the struct are zero and are not defined by the IDL. Older pools can be shorter; missing trailing fields read as `0` / `false`.
- The pool stores the two vault addresses. Each vault is an SPL token account; the raw amount is the little-endian `u64` at offset 64.
- **Base reserve** = `baseVault.amount`.
- **Quote reserve** = `quoteVault.amount + Pool.virtual_quote_reserves`, where `virtual_quote_reserves` is a **signed i128**. Do **not** subtract `Pool.protocol_fees` or `Pool.creator_fees` separately: `virtual_quote_reserves` already equals `boost_reserves − protocol_fees − creator_fees` (where `protocol_fees` is the kept part, after the buyback slice). Raw quote vault alone is **not** the trading liquidity.
- PumpSwap charges every fee in the **quote** token, on both buys and sells. Therefore `FeeModel.side = "quote"` for both directions. `lpBps` is the LP part; `otherBps = protocolBps + creatorBps`. The buyback slice is part of `protocolBps`, not an extra fee.
- The fee bps are **not constants**. They come from the Pump Fees `FeeConfig` PDA (`5PHirr8joyTMp9JMm6nW7hNDVyEYdkzDqazxPD7RaTjx`): flat fees for permissionless pools, market-cap-based tiers for canonical SOL/USDC pools, and exotic flat fees for other canonical quote mints. `GlobalConfig` supplies only the fallback bps when `FeeConfig` is absent, plus the `creator_fee_configurable` / `max_configurable_creator_fee_bps` flags and the buyback split (`buyback_basis_points`). At slot `477301612` the current values are flat `(25, 5, 0)`, canonical SOL tiers starting at `(2, 93, 30)` for market cap `< 420 SOL`, and `GlobalConfig` `(20, 5, 5)`. A live canonical pool is on the `(2, 93, 30)` tier; two live permissionless pools traded at the flat `(25, 5, 0)` tier.

## 1. Program and pool layout

### Program

| Item | Value | Evidence |
|---|---|---|
| Program ID | `pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA` | PUMP_SWAP_README.md, first paragraph; mainnet `getAccountInfo` returns `executable: true`, owner `BPFLoaderUpgradeab1e11111111111111111111111` at slot `477299477` |
| GlobalConfig PDA | `ADyA8hdefvWN2dbGGWFotbzWxrAvLW83WG6QCVXvJKqw` | PUMP_SWAP_README.md "GlobalConfig"; re-derived as `["global_config"]` under the AMM program |
| Pump Fees program | `pfeeUxB6jkeY1Hxd7CsFCAjcbHA9rWtchMGdZ6VojVZ` | IDL `buy`/`sell` account `fee_program`; live `FeeConfig` owner; SDK `pda.js` |
| Pump Fees `FeeConfig` PDA | `5PHirr8joyTMp9JMm6nW7hNDVyEYdkzDqazxPD7RaTjx` | PUMP_SWAP_TRADE_V2.md account 14; re-derived as `["fee_config", pAMM program id]` |

### Pool account

Anchor account discriminator = `sha256("account:Pool")[0..8]` = `f19a6d0411b16dbc` (confirmed on the live pool below). Borsh adds no alignment padding. Fields in IDL order:

| Offset | Size | Field | Type / notes |
|---:|---:|---|---|
| 0 | 8 | discriminator | `f19a6d0411b16dbc` |
| 8 | 1 | `pool_bump` | `u8` |
| 9 | 2 | `index` | `u16` LE; Pump-created pools use `index = 0` (PUMP_SWAP_README.md) |
| 11 | 32 | `creator` | Pubkey; for canonical Pump pools this is the Pump pool-authority PDA |
| 43 | 32 | `base_mint` | Pubkey |
| 75 | 32 | `quote_mint` | Pubkey |
| 107 | 32 | `lp_mint` | Pubkey |
| 139 | 32 | `pool_base_token_account` | Pubkey of the base vault |
| 171 | 32 | `pool_quote_token_account` | Pubkey of the quote vault |
| 203 | 8 | `lp_supply` | `u64` |
| 211 | 32 | `coin_creator` | Pubkey; `11111111111111111111111111111111` on pools without creator fees |
| 243 | 1 | `is_mayhem_mode` | `bool` |
| 244 | 1 | `is_cashback_coin` | `bool` |
| 245 | 16 | `virtual_quote_reserves` | **signed `i128`** LE two's-complement; may be negative |
| 261 | 8 | `creator_fee_bps` | `u64`; `0` means the standard fee schedule |
| 269 | 1 | `can_edit_creator_fee` | `bool`; reserved, always `false` today |
| 270 | 1 | `is_holder_reward` | `bool` |
| 271 | 8 | `protocol_fees` | `u64`; waiting protocol fee in the quote vault |
| 279 | 8 | `creator_fees` | `u64`; waiting creator fee in the quote vault |
| 287 | 13 | — | 13 extra zero bytes in the live 300-byte account; not defined by the IDL |

- Pool PDA seeds: `["pool", index_u16_le, creator, base_mint, quote_mint]` under the AMM program. Re-derived the example pool below and it matched.
- Account length: **300 bytes** on the live example (slot `477299476`), with the current struct ending at 287 and 13 extra zero bytes. The docs do not document a 300-byte size; they only say older pools can be shorter, and fields appended after their layout existed must be read as `0` / `false` (PUMP_SWAP_README.md: "Pools written before an appended field existed are shorter than the current layout; read the missing trailing fields as `0` / `false`.").
- The `Pool` IDL in `idl/pump_amm.json` (docs commit `e244b35…`) is the source of the field order above.

### Vault layout

- Both vaults are SPL Token accounts whose token `owner` is the pool PDA; the accounts themselves are owned by the SPL Token program. The pool stores their addresses, so no ATA derivation is needed.
- SPL Token `Account` layout (`solana-program/token`, commit `4b648c592f08d080c42dacad765ce6f8e39c8bee`, `interface/src/state.rs` lines 87–93):
  - `mint: Pubkey` at offset 0 (32 bytes)
  - `owner: Pubkey` at offset 32 (32 bytes)
  - `amount: u64` at offset **64** (8 bytes LE)
  - the base account is 165 bytes; Token-2022 uses the same base layout and may append extensions.
- In the live example both vaults are 165-byte classical SPL Token accounts owned by the `TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA` program, with token `owner == pool` and the expected mints.

## 2. How reserves are read

### Formula

Let `Q_raw = quoteVault.amount` and `B_raw = baseVault.amount`, both raw on-chain integers. Let `V = Pool.virtual_quote_reserves` (signed i128).

```text
base_reserve_raw  = B_raw
quote_reserve_raw = Q_raw + V
```

Then divide by `10^decimals` of the respective mint:

```text
baseReserve  = base_reserve_raw  / 10^baseMint.decimals
quoteReserve = quote_reserve_raw / 10^quoteMint.decimals
```

`V` is signed. A **negative** `V` is normal on pools that used v2 trades: the program keeps the protocol fee after the buyback slice and the creator fee in the quote vault and subtracts the same amount from `V`, so the effective quote reserve never counts the waiting fees. The official formula is:

> `effective_quote_reserves = pool_quote_token_account.amount + Pool::virtual_quote_reserves`

and

> `Pool::virtual_quote_reserves = boost_reserves - Pool::protocol_fees - Pool::creator_fees`

(VIRTUAL_QUOTE_RESERVES_FEE_ADJUSTMENT.md, "What happens"; PUMP_SWAP_README.md, "Quoting: effective quote reserves".)

**Docs inconsistency, resolved by live data.** The README's field description says `virtual_quote_reserves` "is `0` on all pools today", and the IDL doc comment says "For non-boost pools, value is 0". Both sentences are stale at the pinned commit: the dedicated `VIRTUAL_QUOTE_RESERVES_FEE_ADJUSTMENT.md` and `NEGATIVE_VIRTUAL_QUOTE_RESERVES.md` describe negative values, and the live pool below has `-946809` at slot `477301612`. Implement the signed addition; do not special-case `0`.

### What not to subtract

- **Do not subtract `Pool.protocol_fees` and `Pool.creator_fees` again.** They are already accounted for in `virtual_quote_reserves` (`V = boost_reserves − protocol_fees − creator_fees`). Doing both double-subtracts.
- **Do not use the raw quote vault balance as the reserve.** The docs: "Do not read the raw vault balance as liquidity. It now includes fees waiting to be swept." (VIRTUAL_QUOTE_RESERVES_FEE_ADJUSTMENT.md, "What this means for you".)
- The SDK's `realQuoteReserves` (`quoteVault.amount - protocolFees - creatorFees`) is explicitly the number used by **deposits and withdrawals**; the SDK comment calls the fee buckets "the fee buckets v2 trades left in it, which deposits and withdrawals never touch" (SDK `onlinePumpAmm.js`). It is not the swap/quote reserve; swaps price against `quoteVault.amount + virtualQuoteReserves` (SDK `buyBaseInput` / `sellBaseInput`, and the official quote docs).
- `Pool.protocol_fees` / `Pool.creator_fees` are still useful for display or reconciliation, but they are not a second subtraction in the cost math.

### Live example (slot `477301612`)

Pool `GseMAnNDvntR5uFePZ51yZBXzNSn7GdFPkfHwfr6d77J`:

| Value | Raw | Token units |
|---|---:|---:|
| base vault amount | `675204913731073` | `675204913.731073` (base decimals 6) |
| quote vault amount | `122672892822` | `122.672892822` (quote decimals 9) |
| `virtual_quote_reserves` | `-946809` | `-0.000946809` |
| effective quote reserve | `122671946013` | `122.671946013` |
| `protocol_fees` | `0` | `0` |
| `creator_fees` | `946809` | `0.000946809` |

Here `quote vault + virtual = 122672892822 − 946809 = 122671946013`, and `creator_fees = 946809`, exactly the amount netted out by `V`. `V + protocol_fees + creator_fees = 0`, so this pool is not boosted and `realQuoteReserves` equals the effective quote reserve. This is the pattern the reader must implement.

## 3. Fee rule

### 3.1 Fee token and `FeeModel.side`

Every PumpSwap fee is charged in the **quote** token:

- **Buy** (quote in, base out): the curve quote amount is `q`; the fees are computed on `q`; the user pays `q + lpFee + protocolFee + creatorFee`. The buyback is a split of `protocolFee`, not an additional charge. This is the plan's `(quote, up)` convention: `F = c·fT` with `c = a/(1+fT)`, not the `(input, up)` convention `F = a·fT`.
- **Sell** (base in, quote out): the gross quote output is `o = Y_eff·a/(X+a)`; fees are computed on `o`; the user receives `o − lpFee − protocolFee − creatorFee`. This is the plan's `(quote, down)` convention.

Consequences for `FeeModel`:

```text
side     = "quote"          // both directions
lpBps    = lp fee bps
otherBps = protocol fee bps + effective creator fee bps
```

The creator fee is **not** added when `Pool.coin_creator == 11111111111111111111111111111111`: the SDK explicitly zeroes `coinCreatorFee` in that case, even if the tier's creator bps is non-zero. Cashback and holder-rewards coins change who receives the creator fee, not whether it is charged: it is still part of `otherBps` and is not LP liquidity (PUMP_CASHBACK_README.md; HOLDER_REWARDS_README.md). The buyback fee is a **slice of the protocol fee** (`buyback_basis_points`, currently 5000 = 50%); it is reported separately but is not an additional bps on top of `otherBps`. In v2 the buyback slice leaves the pool immediately and the rest of the protocol fee waits in the vault; in v1 the protocol fee is paid out per trade. In the SDK's buy path the buyback slice is disabled when `is_mayhem_mode` is true, but the protocol fee is still charged. Either way, the full protocol fee is not LP liquidity, so `otherBps` includes all of it.

### 3.2 Where the bps come from — algorithm

`FeeConfig` is the Pump Fees PDA `5PHirr8joyTMp9JMm6nW7hNDVyEYdkzDqazxPD7RaTjx` (`["fee_config", pAMM program id]`, owned by `pfeeUxB6jkeY1Hxd7CsFCAjcbHA9rWtchMGdZ6VojVZ`). The SDK's `computeFeesBps` / `feesForQuoteMint` implement:

```text
if the SDK has no feeConfig loaded (client-side fallback):
    lp = globalConfig.lp_fee_basis_points
    protocol = globalConfig.protocol_fee_basis_points
    creator = globalConfig.coin_creator_fee_basis_points
else:
    if pool.creator == pumpPoolAuthority(pool.base_mint):
        if quoteMint is SOL-like:
            fees = tier(feeConfig.fee_tiers, marketCap)
        else if quoteMint == USDC:
            fees = tier(stable_fee_tiers if non-empty else fee_tiers, marketCap)
        else:
            fees = exotic_flat_fees if not all-zero else flat_fees
    else:
        fees = feeConfig.flat_fees

    if globalConfig.creator_fee_configurable and pool.creator_fee_bps > 0:
        fees.creator = pool.creator_fee_bps

// applied by the buy/sell builders, not inside computeFeesBps:
if pool.coin_creator == default pubkey:
    fees.creator = 0
```

Supporting facts:

- `isPumpPool` is defined in SDK `buy.js` / `fees.js` as `pumpPoolAuthorityPda(baseMint).equals(poolCreator)`. The Pump pool authority is a PDA of the Pump program `6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P` with seeds `["pool-authority", base_mint]` (PUMP_SWAP_CREATOR_FEE_README.md; SDK `pda.js`). Re-derived it for the live example and it equals the pool's `creator`.
- SOL-like quote mints are the default pubkey `11111111111111111111111111111111`, `So11111111111111111111111111111111111111112` (wrapped SOL), and `9pan9bMn5HatX4EJdBwg9VgCa7Uz5HL8N1m5D3NdXejP` (native mint 2022). The SDK's `SOL_LIKE_QUOTE_MINTS` list; constants confirmed from `@solana/spl-token`.
- USDC is `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v` (SDK `USDC_MINT`).
- `pumpFeeConfig` is required by both v1 `buy`/`sell` and v2 `buy_v2`/`sell_v2`; the IDL's `buy` and `sell` account lists include `fee_config` and `fee_program`, and PUMP_SWAP_TRADE_V2.md says "The fee schedule is read from the Pump Fees fee_config account directly." A live v1 `buy` event reports `25/5/0` (the `flat_fees` values), not `GlobalConfig` `20/5/5`; see §3.6. The current `GlobalConfig` values are not the trade fee by themselves.

### 3.3 Market cap and tier selection

`poolMarketCap` (SDK `fees.js`):

```text
circulatingSupply = pool.is_mayhem_mode ? 1_000_000_000_000_000 : baseMint.supply
marketCap = effectiveQuoteReserveRaw * circulatingSupply / baseReserveRaw   // integer division, raw quote units
```

- Use the **effective** quote reserve (`quoteVault.amount + virtual_quote_reserves`), not the raw vault.
- `1_000_000_000_000_000` is `PUMP_AMM_TOTAL_TOKEN_SUPPLY` in the SDK.
- Tier selection (`calculateFeeTier`): if `marketCap < feeTiers[0].market_cap_lamports_threshold`, return `feeTiers[0].fees`; otherwise iterate the tiers from last to first and return the first tier whose threshold is `<= marketCap`. The table is ascending by threshold. `stable_fee_tiers` uses the same rule.

### 3.4 Fee amounts round up

The SDK computes each fee with `ceilDiv`: `fee(amount, bps) = ceilDiv(amount * bps, 10_000)` (SDK `buy.js` / `sell.js`, `function fee`). The live events match ceil rounding for each fee. The permissionless sell at slot `476683397`:

- `quote_amount_out = 1180780920`
- `lp_fee = 2951953` = ceil(1180780920 × 25 / 10000), not floor 2951952
- `protocol_fee = 590391` = ceil(1180780920 × 5 / 10000), not floor 590390
- `user_quote_amount_out = 1177238576` = 1180780920 − 2951953 − 590391

The `buy` at slot `476666473` confirms the same on the buy side: `quote_amount_in = 97829`, `lp_fee = 245` (ceil of 244.5725), `protocol_fee = 49` (ceil of 48.9145), and `user_quote_amount_in = 98123 = 97829 + 245 + 49`. The buyback split is floored: `49 × 5000 / 10000 = 24` in that event.

For TenMon's cost math, the bps schedule is exact; if the implementation needs to match raw on-chain amounts unit-for-unit, round each individual fee **up** after applying the bps. Do not round the final cost down in a way that hides the on-chain rounding.

### 3.5 Current on-chain values (slot `477301612`)

`GlobalConfig` (`ADyA8h…`) decoded fields:

| Field | Value |
|---|---:|
| `lp_fee_basis_points` | `20` |
| `protocol_fee_basis_points` | `5` |
| `coin_creator_fee_basis_points` | `5` |
| `disable_flags` | `0` |
| `buyback_basis_points` | `5000` |
| `creator_fee_configurable` | `true` |
| `max_configurable_creator_fee_bps` | `300` |
| `mayhem_mode_enabled` | `true` |
| `is_cashback_enabled` | `true` |

`FeeConfig` (`5PHirr…`) decoded fields at the same slot:

| Field | Value |
|---|---|
| `flat_fees` `(lp, protocol, creator)` | `(25, 5, 0)` |
| `exotic_flat_fees` | `(20, 5, 5)` |
| `fee_tiers` count | `25` |
| first `fee_tiers` entry | threshold `0`, fees `(2, 93, 30)` |
| second `fee_tiers` entry | threshold `420000000000` (420 SOL in lamports), fees `(20, 5, 95)` |
| last `fee_tiers` entry | threshold `98240000000000` (98,240 SOL), fees `(20, 5, 5)` |
| `stable_fee_tiers` count | `25` |
| first `stable_fee_tiers` entry | threshold `0`, fees `(2, 93, 30)` |
| second `stable_fee_tiers` entry | threshold `59000000000` (59,000 USDC in 6-decimal units), fees `(20, 5, 95)` |
| last `stable_fee_tiers` entry | threshold `20000000000000` (20,000,000 USDC), fees `(20, 5, 5)` |

These values are **current at the named slot**; they are admin-updatable and must be read at runtime. Do not hardcode the table.

### 3.6 Live examples

**Canonical Pump pool — dynamic tier.** Pool `GseMAnNDvntR5uFePZ51yZBXzNSn7GdFPkfHwfr6d77J` at slot `477301612`:

- `creator = 9XDYTfQKwW8sHPqnFdUreMmtmffmkHVPGTNV2e3LKxNW` = Pump pool authority for base mint `7LSsEoJGhLeZzGvDofTdNg7M3JttxQqGWNLo6vWMpump`.
- `quote_mint = So111…112`, `coin_creator = 5L5k7gtNLbeXdzpvNrFshg1E1id1ceUDfc6vPUTxp98q`, `creator_fee_bps = 0`.
- effective quote = `122671946013` lamports; base supply = `999199389246581`; base reserve = `675204913731073`.
- market cap = `181535606511.742571869…` lamports = `181.535606511…` SOL, which is `< 420 SOL`, so the first tier `(2, 93, 30)` applies: `lpBps = 2`, `otherBps = 93 + 30 = 123`, total `125` bps.
- Independent event check: SellEvent at slot `475737763`, signature `3SMY3o2oyV78hvQrXiXPjhDnofEHMX3r2c5yPRwQDhEtBVjdVcURkhGAgZxUcCjMHCyDkzFDgneG83GHDnpbY6pS`, reports `lp_fee_basis_points = 2`, `protocol_fee_basis_points = 93`, `coin_creator_fee_basis_points = 30`.

**Permissionless pool — flat fees.** Pool `DTP27hzwHy4HiDCqNAkTsCa1dpR4Gr7Zz6ymP29J87Y8`:

- at slot `477301354`: `creator = BjnQs7N7paRYd4bauZdmw1UQuuwwT1LpCHTgTfNC67aA` (not a Pump pool authority), `quote_mint = 7LSs…pump`, `coin_creator = 111…111`, `virtual_quote_reserves = 0`, `protocol_fees = 0`, `creator_fees = 0`.
- SellEvent at slot `476683397`, signature `5RNwewx9dYwSWNsJv1QvUEsFUzi6TofaQu4iq92oFMqJmAY7znRsz1ktyAhooUbsrRKxP1nrgqdMEVPWxLKBNZr3`, reports `lp_fee_basis_points = 25`, `protocol_fee_basis_points = 5`, `coin_creator_fee_basis_points = 0`, matching `flatFees = (25, 5, 0)`, not `GlobalConfig` `(20, 5, 5)`.
- This also shows why the canonical check matters: this pool's quote is a pump token, but because it is permissionless, `flatFees` applies; `exoticFlatFees` is only for canonical pools with a non-SOL/non-USDC quote.

**Second permissionless pool — buy side (v1).** Pool `CWb64PXZ7y6itb8HRBKrqgj6fdXJAxSU8HFqB1BwR9Ho` (creator `7MFPsPXFDeG8qEHWfCGHErtrwg8m9Bq8z4vSjV9Qrskw` at slot `477303975`, not the Pump pool authority for base mint `2fWhwz3187tvX8HgUCALbZy5FD2DRBx7stt9HqSbQdTk`), BuyEvent at slot `476666473`, signature `5CSsYq2BExdMaAx8xRRjEhNqUfZLPbmuuM4WbUPQgGzMaQTVWX1RTe9Az2ZQPqxNQey49Je1MErjwKj6JjUccqfi`:

- `ix_name = buy` (the v1 instruction), `quote_amount_in = 97829`, `lp_fee = 245`, `protocol_fee = 49`, `user_quote_amount_in = 98123`, fee bps `25/5/0`, `coin_creator = 111…111`, `coin_creator_fee = 0`.
- The bps match `FeeConfig.flat_fees`, not `GlobalConfig` `(20, 5, 5)`. This is the live proof that even the v1 `buy` path reads the Pump Fees config.

### 3.7 Mapping summary for `FeeModel`

| Direction | PumpSwap action | `side` | `lpBps` | `otherBps` |
|---|---|---|---|---|
| up | buy (quote in, base out) | `"quote"` | `fees.lp` | `fees.protocol + fees.creator` (creator zero if `coin_creator == default`) |
| down | sell (base in, quote out) | `"quote"` | `fees.lp` | `fees.protocol + fees.creator` (creator zero if `coin_creator == default`) |

For the live canonical pool this is `{ side: "quote", lpBps: 2, otherBps: 123 }`; for the live permissionless pools it is `{ side: "quote", lpBps: 25, otherBps: 5 }`. These are exact only at the slots named with each example; the fee table can change.

## 4. Where fee values live on-chain

### 4.1 `GlobalConfig` — `ADyA8hdefvWN2dbGGWFotbzWxrAvLW83WG6QCVXvJKqw`

Anchor discriminator `95089ccaa0fcb0d9`; space 949 bytes; owner `pAMM…`. Offsets:

| Offset | Size | Field |
|---:|---:|---|
| 0 | 8 | discriminator |
| 8 | 32 | `admin` |
| 40 | 8 | `lp_fee_basis_points` |
| 48 | 8 | `protocol_fee_basis_points` |
| 56 | 1 | `disable_flags` |
| 57 | 256 | `protocol_fee_recipients[8]` |
| 313 | 8 | `coin_creator_fee_basis_points` |
| 321 | 32 | `admin_set_coin_creator_authority` |
| 353 | 32 | `whitelist_pda` |
| 385 | 32 | `reserved_fee_recipient` |
| 417 | 1 | `mayhem_mode_enabled` |
| 418 | 224 | `reserved_fee_recipients[7]` |
| 642 | 1 | `is_cashback_enabled` |
| 643 | 256 | `buyback_fee_recipients[8]` |
| 899 | 8 | `buyback_basis_points` |
| 907 | 32 | `boost_authority` |
| 939 | 1 | `boost_enabled` |
| 940 | 1 | `creator_fee_configurable` |
| 941 | 8 | `max_configurable_creator_fee_bps` |
| 949 | — | end |

### 4.2 `FeeConfig` — `5PHirr8joyTMp9JMm6nW7hNDVyEYdkzDqazxPD7RaTjx`

Anchor discriminator `8f3492bbdb7b4c9b`; space 4097 bytes; owner `pfeeUx…`; PDA seeds `["fee_config", pAMMBay6…]`. Layout (matches the live 4097-byte account):

| Offset | Size | Field |
|---:|---:|---|
| 0 | 8 | discriminator |
| 8 | 1 | `bump` |
| 9 | 32 | `admin` |
| 41 | 24 | `flat_fees`: `lp_fee_bps`, `protocol_fee_bps`, `creator_fee_bps` (3 × u64) |
| 65 | 4 + 40·N | `fee_tiers`: u32 count, then N × (`u128` threshold + 3 × u64 fees) |
| 65 + 4 + 40·N | 4 + 40·M | `stable_fee_tiers`: same encoding |
| 65 + (4 + 40·N) + (4 + 40·M) | 24 | `exotic_flat_fees`: 3 × u64 |
| 2097 | 2000 | zero bytes in the current account after 25 + 25 tiers; not IDL fields |

At slot `477301612`: `N = 25`, `M = 25`, so the decoded fields end at 2097 and bytes 2097–4096 are zero. The account is allocated to 4097 bytes; the trailing 2000 bytes are not IDL fields. Read the counts from the account, not from this example.

### 4.3 `Pool` fields that affect fees

- `creator` — canonical Pump pool check.
- `base_mint`, `quote_mint` — supply/decimals and quote-mint branch.
- `coin_creator` — zeroes the creator fee when default.
- `creator_fee_bps` — per-pool override when `GlobalConfig.creator_fee_configurable` is true and the value is `> 0`.
- `virtual_quote_reserves`, `protocol_fees`, `creator_fees` — reserve adjustment (not extra fee bps).
- `is_mayhem_mode` — market-cap circulating-supply constant (and fee-recipient selection in the SDK).

### 4.4 Base mint

`Mint` layout (`solana-program/token`, commit `4b648c…`, `interface/src/state.rs` lines 16–30): `supply: u64` at offset 36, `decimals: u8` at offset 44, base length 82. Both are needed: supply for the market-cap tier, decimals for converting raw reserves to token units. The quote mint's decimals are also needed for the quote reserve.

## 5. Implications for Task 5 (interface gaps)

Task 5's interface (PLAN Task 5, T-05) is `PumpSwapAccounts { poolOwner, pool, baseVault, quoteVault, slot, at }` and `parsePumpSwapPool(address, acc, quoteUsd)`. Two gaps follow from the facts above:

1. **Token units need mint decimals; the tier needs base supply.** The buffers identify the mints (via `Pool.base_mint` / `quote_mint` and the vault `mint` field) but do not contain the mints' `decimals` or the base mint's `supply`. `PoolState.baseReserve` and `quoteReserve` are token units (PLAN's `PoolState`), so `parsePumpSwapPool` cannot fill them from these buffers alone. Do not hardcode 6/9. The clean fix is to add `baseMint: Buffer` and `quoteMint: Buffer` to `PumpSwapAccounts` (or explicit `baseDecimals`, `quoteDecimals`, `baseSupply`) and fetch them in the same `getMultipleAccounts` call as the pool and vaults. This changes Task 5's interface, so it needs Claude's approval.
2. **Exact fee bps need `FeeConfig` (and the `GlobalConfig` gate).** The pool buffer has only `creator_fee_bps`; `lp` and `protocol` live in `FeeConfig`, and the override gate lives in `GlobalConfig`. With the interface as written, the honest `fee.exactness` is `unverified`, with a note naming the missing accounts. If Claude approves the same extension, add `globalConfig: Buffer` and `feeConfig: Buffer` to `PumpSwapAccounts` and the read, then label the fee `exact` at that slot. `FeeConfig` is 4,097 bytes but cheap to fetch; cache it by slot if needed, but read it at runtime.

The plan's prescribed read — pool, then both vaults in one `getMultipleAccounts` — is enough for the raw vault amounts and the slot, and `virtual_quote_reserves` is in the pool, so the **raw vault amounts** are exact. It is not enough for token-unit reserves or exact fee bps. There is also a slot-mixing risk: the card takes `slot` from the vault call but `virtual_quote_reserves` from the earlier pool fetch; a trade between the two calls would make the effective quote reserve a mix of two slots. Re-fetch the pool in the vault call before labeling that reserve `exact` at the vault slot. This is a recommendation for Claude/Hydrogen; V-01 changes no product code.

For reference, if the read is extended, one call with `[pool, baseVault, quoteVault, GLOBAL_CONFIG_PDA, FEE_CONFIG_PDA, baseMint, quoteMint]` pins every input to one context slot. Including the pool again avoids mixing the pool's fields from an earlier slot with the vaults from a later one. If the interface cannot change, Task 5 cannot honestly fill `PoolState.baseReserve`/`quoteReserve` in token units or label the fee `exact`; that needs Claude's decision. Do not substitute the `GlobalConfig` 20/5/5 values, which none of the live examples used.

Reading `protocol_fees` / `creator_fees` is optional for pricing but useful for a note; remember they are already netted by `virtual_quote_reserves`.

## 6. Evidence and reproducibility

Read-only RPC used: `https://api.mainnet-beta.solana.com` (public mainnet endpoint). No keys, no signing.

- One `getMultipleAccounts` at slot `477301612` for `[GlobalConfig, FeeConfig, Pool GseM…, base vault, quote vault, base mint, quote mint]`. Decoded with the IDL offsets above.
- `getAccountInfo` for the program at slot `477299477`: executable, owner BPF loader.
- `getAccountInfo` for pool `GseM…` at slot `477299476`: 300 bytes, discriminator `f19a6d0411b16dbc`, struct end 287, tail 13 zero bytes.
- `getAccountInfo` for pool `DTP27…` at slot `477301354`: permissionless, flat-fee example.
- `getAccountInfo` for pool `CWb64…` at slot `477303975`: creator `7MFPs…`, base mint `2fWh…`, quote mint `DtR4…`, flat-fee example.
- `getTransaction` for the three events named in §3.6 (one buy, two sells), decoded with the IDL `BuyEvent` / `SellEvent` field order.
- PDA re-derivations (Node `@solana/web3.js@1.98.4`): `FeeConfig` → `5PHirr…`, Pump pool authority for `7LSs…` → `9XDY…`, pool PDA for the example → `GseM…`.

## Sources

- PumpSwap program/state/quoting: https://github.com/pump-fun/pump-public-docs/blob/e244b35ba70864c029411e81ed1bbd4dee4d2926/docs/PUMP_SWAP_README.md (commit `e244b35ba70864c029411e81ed1bbd4dee4d2926`, 2026-11-27)
- PumpSwap v2 trades / fee config account: https://github.com/pump-fun/pump-public-docs/blob/e244b35ba70864c029411e81ed1bbd4dee4d2926/docs/instructions/PUMP_SWAP_TRADE_V2.md
- Virtual quote reserves and fee adjustment: https://github.com/pump-fun/pump-public-docs/blob/e244b35ba70864c029411e81ed1bbd4dee4d2926/docs/VIRTUAL_QUOTE_RESERVES_FEE_ADJUSTMENT.md
- Negative virtual quote reserves (signed handling): https://github.com/pump-fun/pump-public-docs/blob/e244b35ba70864c029411e81ed1bbd4dee4d2926/docs/NEGATIVE_VIRTUAL_QUOTE_RESERVES.md
- Fee sweeps and pooled fee buckets: https://github.com/pump-fun/pump-public-docs/blob/e244b35ba70864c029411e81ed1bbd4dee4d2926/docs/instructions/SWEEP_FEES.md
- Fee recipients: https://github.com/pump-fun/pump-public-docs/blob/e244b35ba70864c029411e81ed1bbd4dee4d2926/docs/FEE_RECIPIENTS.md
- Cashback and holder rewards (creator-fee recipient changes, not the bps): https://github.com/pump-fun/pump-public-docs/blob/e244b35ba70864c029411e81ed1bbd4dee4d2926/docs/PUMP_CASHBACK_README.md and https://github.com/pump-fun/pump-public-docs/blob/e244b35ba70864c029411e81ed1bbd4dee4d2926/docs/HOLDER_REWARDS_README.md
- Program IDL: https://github.com/pump-fun/pump-public-docs/blob/e244b35ba70864c029411e81ed1bbd4dee4d2926/idl/pump_amm.json
- Creator-fee history (canonical pool definition, GlobalConfig field): https://github.com/pump-fun/pump-public-docs/blob/e244b35ba70864c029411e81ed1bbd4dee4d2926/docs/PUMP_SWAP_CREATOR_FEE_README.md
- Official SDK: https://www.npmjs.com/package/@pump-fun/pump-swap-sdk/v/2.2.0 (published 2026-10-19T14:19:05.641Z; tarball `https://registry.npmjs.org/@pump-fun/pump-swap-sdk/-/pump-swap-sdk-2.2.0.tgz`). Relevant files: `dist/sdk/fees.js` (`computeFeesBps`, `feesForQuoteMint`, `calculateFeeTier`, `poolMarketCap`), `dist/sdk/buy.js` / `sell.js` (`fee`, `buyBaseInput`, `sellBaseInput`), `dist/sdk/onlinePumpAmm.js` (`realQuoteReserves`).
- SPL Token account/mint layout: https://github.com/solana-program/token/blob/4b648c592f08d080c42dacad765ce6f8e39c8bee/interface/src/state.rs#L16-L30 and #L87-L93 (commit `4b648c592f08d080c42dacad765ce6f8e39c8bee`)
- Solana explorer links for the named evidence: `https://explorer.solana.com/address/GseMAnNDvntR5uFePZ51yZBXzNSn7GdFPkfHwfr6d77J`, `https://explorer.solana.com/tx/3SMY3o2oyV78hvQrXiXPjhDnofEHMX3r2c5yPRwQDhEtBVjdVcURkhGAgZxUcCjMHCyDkzFDgneG83GHDnpbY6pS`, `https://explorer.solana.com/tx/5RNwewx9dYwSWNsJv1QvUEsFUzi6TofaQu4iq92oFMqJmAY7znRsz1ktyAhooUbsrRKxP1nrgqdMEVPWxLKBNZr3`, `https://explorer.solana.com/tx/5CSsYq2BExdMaAx8xRRjEhNqUfZLPbmuuM4WbUPQgGzMaQTVWX1RTe9Az2ZQPqxNQey49Je1MErjwKj6JjUccqfi`

## UNVERIFIED

- `UNVERIFIED`: the PumpSwap program's Rust source is not public in the docs repository; the layout and fee logic above are verified against the official IDL, official docs, official SDK `2.2.0`, and live mainnet accounts/events, not against program source.
- `UNVERIFIED`: the `FeeConfig`-absent fallback is taken from SDK code; no live pool without a `FeeConfig` account was found to observe it. The account currently exists.
- `UNVERIFIED`: Token-2022 transfer fees on the base or quote mint are not modelled by the plan's `FeeModel`. For a pool whose base/quote mint has a transfer fee, the cost math would need an extra term; do not claim exactness there. The live example uses classical SPL Token mints.
- `UNVERIFIED`: the fee table is current only at slot `477301612`; admin updates can change it. Read it at runtime.
- `UNVERIFIED`: the purpose of the 13 zero bytes past the 287-byte `Pool` struct in the live 300-byte account. The IDL does not define them; this note ignores them.
- `UNVERIFIED`: the buyback split's rounding is observed as floor in one v1 buy event (`49 → 24`), not proven for every path. It does not change `FeeModel.otherBps`.
