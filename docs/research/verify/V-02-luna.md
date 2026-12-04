# V-02: CoinGecko API facts

**Owner:** Luna

**Docs read:** 2026-12-04 UTC

## Question

What are the official CoinGecko Pro/Analyst and Demo API roots and auth headers, the token-pools, pool-by-address, and token-price-by-mint routes and parameters, PumpSwap's DEX id, the plan limits, and the attribution text/link?

## Answer

### Base URL and authentication

| Key | API root | Recommended header |
|---|---|---|
| Paid Pro plans, including Analyst | `https://pro-api.coingecko.com/api/v3/` | `x-cg-pro-api-key: <key>` |
| Free Demo plan | `https://api.coingecko.com/api/v3/` | `x-cg-demo-api-key: <key>` |

On-chain routes append `/onchain/...` to the root. Both authentication pages list a query-string alternative (`x_cg_pro_api_key` or `x_cg_demo_api_key`), but CoinGecko recommends the header and warns that query strings can expose keys in logs and browser history. Keep keys server-side.

### Routes for network `solana`

The `/onchain/networks` endpoint returns the network IDs to use; the ID used for Solana is `solana`.

| Purpose | Method and path | Path values | Query parameters and documented defaults |
|---|---|---|---|
| Token's top pools | `GET /onchain/networks/{network}/tokens/{token_address}/pools` | `network`; token mint in `token_address` | `include` (comma-separated: `base_token`, `quote_token`, `dex`); `include_inactive_source=false`; `page=1`; `sort=h24_volume_usd_liquidity_desc` (options: `h24_volume_usd_liquidity_desc`, `h24_tx_count_desc`, `h24_volume_usd_desc`); `include_gt_community_data=false` |
| One pool by address | `GET /onchain/networks/{network}/pools/{address}` | `network`; pool address in `address` | `include` (comma-separated: `base_token`, `quote_token`, `dex`); `include_volume_breakdown=false`; `include_composition=false` |
| Token price by mint | `GET /onchain/simple/networks/{network}/token_price/{addresses}` | `network`; `addresses` is one or more comma-separated token mints | `include_market_cap=false`; `mcap_fdv_fallback=false`; `include_24hr_vol=false`; `include_24hr_price_change=false`; `include_total_reserve_in_usd=false`; `include_inactive_source=false` |

Token-pools returns up to 20 pools per page; pages beyond 10 require Analyst or above. The token-price route accepts up to 30 addresses on Demo and up to 100 on Analyst or above.

### PumpSwap DEX id

The DEX id is `pumpswap` (display name `PumpSwap`). CoinGecko's Solana DEX data response includes that exact id/name pair. Do not use `pump-fun` as the PumpSwap id: a separate specific-pool example in the API docs uses `pump-fun` for a Pump.fun pool.

### Rate limits and allowance

- Demo: 100 requests per minute.
- Analyst: 500 requests per minute and 500,000 call credits per month.
- CoinGecko's authentication guide says each successful HTTP 200 request uses one credit. Monthly credits and per-minute limits depend on the plan; failed 4xx/5xx requests still count toward the per-minute limit.

### Attribution

CoinGecko's attribution guide lists `Source: CoinGecko` and `Powered by CoinGecko API` as market-data text options, and `Powered by CoinGecko API` as an on-chain-data option. It allows a hyperlink to `https://www.coingecko.com/en/api` (with a trailing slash also used in the guide). The repository's required display string is `Data: CoinGecko` linked to `https://www.coingecko.com/en/api`; that exact string is not one of the guide's quoted examples, so whether that wording alone satisfies the guide is **UNVERIFIED**. The guide's on-chain alternatives name GeckoTerminal or CoinGecko API.

## Exact documentation excerpts

- Pro auth: “Header (recommended)”; `x-cg-pro-api-key`; Pro root `https://pro-api.coingecko.com/api/v3/`.
- Demo auth: “Header (recommended)”; `x-cg-demo-api-key`; Demo root `https://api.coingecko.com/api/v3/`.
- Top-pools limit: “Returns up to 20 pools per page.” Pages beyond 10 require “Analyst plan or above.”
- Token price: supports 30 addresses on Demo; Analyst or above supports 100.
- Attribution guide market-data examples include “Source: CoinGecko”; the on-chain section includes “Powered by CoinGecko API.”

## Sources

All pages below were read 2026-12-04 UTC:

- [Pro API Authentication](https://docs.coingecko.com/reference/authentication) — paid plan root and header.
- [Demo API Authentication](https://docs.coingecko.com/demo/reference/authentication) — Demo root and header.
- [Top Pools by Token Address](https://docs.coingecko.com/demo/reference/top-pools-contract-address) — token pools route, parameters, page size and Analyst pagination gate.
- [Specific Pool Data by Pool Address](https://docs.coingecko.com/demo/reference/pool-address) — pool route and parameters.
- [Token Price by Token Addresses](https://docs.coingecko.com/demo/reference/onchain-simple-price) — token price route, parameters and address cap.
- [Networks List](https://docs.coingecko.com/reference/networks-list) — network IDs are resolved through this endpoint.
- [DEXs List by Network](https://docs.coingecko.com/reference/dexes-list) — DEX ids are resolved through this endpoint.
- [CoinGecko Solana DEX data](https://www.coingecko.com/en/api/solana) — response includes DEX id `pumpswap` and name `PumpSwap`.
- [Errors & Rate Limits](https://docs.coingecko.com/docs/errors-and-rate-limits) — Demo request limit, plan-dependent paid limits, and failed-request behavior.
- [API pricing](https://www.coingecko.com/en/api/pricing) — Analyst limits read as 500 requests/min and 500k call credits/month.
- [Attribution Guide](https://brand.coingecko.com/resources/attribution-guide) — approved attribution wording and links.
