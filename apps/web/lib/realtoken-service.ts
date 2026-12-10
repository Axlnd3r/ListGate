// Real-token check service (ListGate L-2): collects CoinGecko facts for one mint and runs the pure
// rules in @tenmon/core/realtoken. A failed call never becomes a pass: the fact turns into "unknown"
// and the failure is listed in `errors`.
//
// CoinGecko calls per check (cached 60 s by the client): token info, ticker search (1–2 pages),
// multi-token data for the matches, and the token's pools (often shared with the page).
import {
  checkRealToken,
  foldTicker,
  type RealTokenReport,
  type TokenFacts,
  type TwinFacts,
} from "@tenmon/core";
import type { CgPool, CgSearch, CgToken, CgTokenInfo, CoinGeckoClient } from "@tenmon/data/coingecko";

export interface RealTokenSource {
  what: string;
  endpoint: string;
  at: string;
}

export interface RealTokenResult {
  report: RealTokenReport;
  sources: RealTokenSource[];
  errors: string[];
  readAt: string;
}

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export async function buildRealTokenReport(
  mint: string,
  d: { cg: CoinGeckoClient; now: () => Date },
  pools?: CgPool[],
): Promise<RealTokenResult> {
  const sources: RealTokenSource[] = [];
  const errors: string[] = [];
  const now = d.now().toISOString();

  let info: CgTokenInfo | null = null;
  try {
    info = await d.cg.tokenInfo(mint);
    sources.push({ what: "token info", endpoint: info.endpoint, at: info.at });
  } catch (e) {
    errors.push(`token info: ${msg(e)}`);
  }
  if (!info) return { report: checkRealToken({ token: null, twins: null, searchedPools: 0, now }), sources, errors, readAt: now };

  // Tokens that share the ticker (or the name), from CoinGecko's pool search for the ticker.
  const query = info.symbol || info.name;
  let found: CgSearch["tokens"] | null = null;
  let searched = 0;
  if (query) {
    try {
      const p1 = await d.cg.searchTokens(query, 1);
      sources.push({ what: `pool search "${query}"`, endpoint: p1.endpoint, at: p1.at });
      found = p1.tokens;
      searched = p1.pools;
      if (p1.pools >= 20) {
        const p2 = await d.cg.searchTokens(query, 2);
        sources.push({ what: `pool search "${query}", page 2`, endpoint: p2.endpoint, at: p2.at });
        found = [...found, ...p2.tokens];
        searched += p2.pools;
      }
    } catch (e) {
      errors.push(`ticker search: ${msg(e)}`);
      if (found === null) searched = 0;
    }
  }
  const mine = foldTicker(info.symbol);
  const myName = foldTicker(info.name);
  const matches = (found ?? []).filter(
    (t) => t.mint !== mint && ((mine !== "" && foldTicker(t.symbol) === mine) || (myName !== "" && foldTicker(t.name) === myName)),
  );

  // Liquidity of this token and of its matches, in one call.
  let multi: Map<string, CgToken> = new Map();
  try {
    const list = await d.cg.tokensMulti([mint, ...matches.map((t) => t.mint)].slice(0, 30));
    multi = new Map(list.map((t) => [t.mint, t]));
    if (list[0]) sources.push({ what: "multi-token data", endpoint: list[0].endpoint, at: list[0].at });
  } catch (e) {
    errors.push(`multi-token data: ${msg(e)}`);
  }

  // Oldest pool, from the token's pools.
  let firstPoolAt: string | null = null;
  try {
    const ps = pools ?? (await d.cg.tokenPools(mint));
    const times = ps.map((p) => p.createdAt).filter((t): t is string => !!t && Number.isFinite(Date.parse(t)));
    firstPoolAt = times.sort()[0] ?? null;
    if (ps[0]) sources.push({ what: "token pools", endpoint: ps[0].endpoint, at: ps[0].reserveUsd.at });
  } catch (e) {
    errors.push(`token pools: ${msg(e)}`);
  }

  const token: TokenFacts = {
    mint,
    symbol: info.symbol,
    name: info.name,
    coingeckoCoinId: info.coingeckoCoinId,
    totalReserveUsd: multi.get(mint)?.totalReserveUsd ?? null,
    firstPoolAt,
    mintAuthority: info.mintAuthority,
    freezeAuthority: info.freezeAuthority,
    isHoneypot: info.isHoneypot,
    holdersCount: info.holdersCount,
    top10Pct: info.top10Pct,
    devHoldingPct: info.devHoldingPct,
    categories: info.categories,
    gtScore: info.gtScore,
  };
  const twins: TwinFacts[] | null =
    found === null
      ? null
      : matches.map((t) => ({
          mint: t.mint,
          symbol: t.symbol,
          name: t.name,
          coingeckoCoinId: t.coingeckoCoinId ?? multi.get(t.mint)?.coingeckoCoinId ?? null,
          totalReserveUsd: multi.get(t.mint)?.totalReserveUsd ?? null,
        }));

  return { report: checkRealToken({ token, twins, searchedPools: searched, now }), sources, errors, readAt: now };
}
