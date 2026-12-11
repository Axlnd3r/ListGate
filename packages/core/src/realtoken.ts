// Real-token check (ListGate L-2, DECISIONS 2026-12-10): before you size a position, is this mint the
// token you think it is? Pure and deterministic: the same facts always give the same report. The facts
// come from CoinGecko (token info, the pool search for the same ticker, multi-token data) and are
// collected in apps/web/lib/realtoken-service.ts.
//
// The idea of a fixed rule set that a model may explain but never change comes from the author's
// earlier GoldenRules project (Base, Nov 2026); this Solana version was written from scratch on 10 Dec.
//
// What it can say:   "this mint is the CoinGecko-listed coin X", "this mint is NOT the listed X",
//                    "a bigger token uses this ticker", "nothing found", plus risk rows.
// What it never says: "safe". No red flags found is not a guarantee.
import type { Decimal } from "decimal.js";
import { D } from "./decimal";

export type TriState = "yes" | "no" | "unknown";

/** Facts about the mint being checked (CoinGecko on-chain token info + multi-token data + pools). */
export interface TokenFacts {
  mint: string;
  symbol: string;
  name: string;
  coingeckoCoinId: string | null;
  totalReserveUsd: Decimal | null; // all of the token's pools, CoinGecko
  firstPoolAt: string | null; // ISO time of its oldest pool, CoinGecko
  mintAuthority: TriState;
  freezeAuthority: TriState;
  isHoneypot: TriState;
  holdersCount: number | null;
  top10Pct: Decimal | null; // share of supply held by the top 10 holders, in percent
  devHoldingPct: Decimal | null; // share held by the creator's address, in percent
  categories: string[];
  gtScore: number | null; // GeckoTerminal score 0..100 (CoinGecko's own composite)
}

/** Another token found by CoinGecko's pool search for the same ticker. */
export interface TwinFacts {
  mint: string;
  symbol: string;
  name: string;
  coingeckoCoinId: string | null;
  totalReserveUsd: Decimal | null;
}

export interface RealTokenInput {
  token: TokenFacts | null; // null: CoinGecko token info could not be read
  twins: TwinFacts[] | null; // null: the ticker search failed
  searchedPools: number; // pools scanned by the ticker search
  now: string; // ISO, used for the pool age
}

export type Identity = "LISTED" | "TICKER_TAKEN" | "LOOKALIKE" | "UNLISTED" | "UNKNOWN";
export type Headline = "NO RED FLAGS FOUND" | "CAUTION" | "STOP" | "UNKNOWN";
export type RowStatus = "ok" | "info" | "warn" | "fail" | "unknown";

export interface RealTokenRow {
  id: "listed" | "ticker" | "honeypot" | "mint" | "freeze" | "holders" | "dev" | "age" | "score";
  label: string;
  status: RowStatus;
  detail: string;
}

export interface TwinView extends TwinFacts {
  listed: boolean;
  match: "ticker" | "name"; // what matched: the ticker (folded) or only the name
  lookAlike: boolean; // the ticker matches only after folding look-alike characters (B0NK, Cyrillic)
  reserveRatio: Decimal | null; // twin reserve / this token's reserve
}

export interface RealTokenReport {
  mint: string;
  symbol: string | null;
  name: string | null;
  identity: Identity;
  headline: Headline;
  summary: string;
  listedAs: string | null; // CoinGecko coin id when listed
  issuerBacked: boolean;
  /** The listed token that owns this ticker, when this mint is not it. */
  realOne: TwinView | null;
  twins: TwinView[];
  rows: RealTokenRow[];
}

// ── thresholds (policy, shown in the methodology; not measured) ──
export const LOOKALIKE_MIN_RATIO = 10; // a twin with ≥ 10× this token's liquidity…
export const LOOKALIKE_MIN_USD = 10_000; // …and at least $10k of it is "a bigger token with this ticker"
export const TOP10_WARN_PCT = 50;
export const FEW_HOLDERS = 100;
export const DEV_WARN_PCT = 10;
export const YOUNG_POOL_HOURS = 24;

// Characters that render like Latin letters. Folded before tickers are compared, so "B0NK" and a
// Cyrillic "ВОNK" match "BONK". Digits other than 0 are kept: BONK2 is a different ticker.
const LOOKALIKES: Record<string, string> = {
  "0": "o",
  а: "a", в: "b", е: "e", к: "k", м: "m", н: "h", о: "o", р: "p", с: "c", т: "t", у: "y", х: "x", і: "i", ј: "j", ѕ: "s",
  α: "a", β: "b", ε: "e", ι: "i", κ: "k", ν: "v", ο: "o", ρ: "p", τ: "t", υ: "u", χ: "x",
};

/** Lowercase, NFKC, no "$", spaces or punctuation. "$Bonk " → "bonk". */
export function plainTicker(s: string): string {
  return s.normalize("NFKC").toLowerCase().replace(/^\$+/, "").replace(/[^\p{L}\p{N}]/gu, "");
}

/** plainTicker, then look-alike characters folded to Latin. "B0NK" and "ВОНК"-style spellings meet "bonk". */
export function foldTicker(s: string): string {
  return [...plainTicker(s)].map((c) => LOOKALIKES[c] ?? c).join("");
}

const ISSUER_RE = /tokeni[sz]ed|stablecoin|real world|\brwa\b/i;
/** Tokens whose issuer is expected to keep mint and freeze rights (tokenized stocks, RWAs, stablecoins). */
export function isIssuerBacked(categories: string[]): boolean {
  return categories.some((c) => ISSUER_RE.test(c));
}

const usdShort = (v: Decimal): string => {
  const n = v.toNumber();
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}k`;
  if (n >= 1) return `$${n.toFixed(2)}`;
  return `$${v.toSignificantDigits(2).toFixed()}`;
};
/** "25×", or "over 1,000×" when the other side is near zero. */
export const ratioText = (r: Decimal): string => (r.gte(1000) ? "over 1,000×" : `${r.toFixed(0)}×`);
const short = (mint: string) => `${mint.slice(0, 4)}…${mint.slice(-4)}`;

function twinViews(token: TokenFacts, twins: TwinFacts[]): TwinView[] {
  const mine = foldTicker(token.symbol);
  const myName = foldTicker(token.name);
  const seen = new Set<string>([token.mint]);
  const out: TwinView[] = [];
  for (const t of twins) {
    if (seen.has(t.mint)) continue;
    const tickerMatch = mine !== "" && foldTicker(t.symbol) === mine;
    const nameMatch = myName !== "" && foldTicker(t.name) === myName;
    if (!tickerMatch && !nameMatch) continue;
    seen.add(t.mint);
    const ratio =
      t.totalReserveUsd && token.totalReserveUsd && token.totalReserveUsd.gt(0) ? t.totalReserveUsd.div(token.totalReserveUsd) : null;
    out.push({
      ...t,
      listed: t.coingeckoCoinId !== null,
      match: tickerMatch ? "ticker" : "name",
      lookAlike: tickerMatch && plainTicker(t.symbol) !== plainTicker(token.symbol),
      reserveRatio: ratio,
    });
  }
  // Deterministic order: listed first, then by liquidity, then by mint.
  return out.sort(
    (a, b) =>
      Number(b.listed) - Number(a.listed) ||
      (b.totalReserveUsd ?? new D(-1)).cmp(a.totalReserveUsd ?? new D(-1)) ||
      (a.mint < b.mint ? -1 : a.mint > b.mint ? 1 : 0),
  );
}

function isBigger(t: TwinView, token: TokenFacts): boolean {
  if (!t.totalReserveUsd || t.totalReserveUsd.lt(LOOKALIKE_MIN_USD)) return false;
  if (!token.totalReserveUsd) return false; // no claim without our own liquidity
  if (token.totalReserveUsd.lte(0)) return true;
  return t.totalReserveUsd.gte(token.totalReserveUsd.times(LOOKALIKE_MIN_RATIO));
}

export function checkRealToken(input: RealTokenInput): RealTokenReport {
  const { token } = input;
  if (!token) {
    return {
      mint: "",
      symbol: null,
      name: null,
      identity: "UNKNOWN",
      headline: "UNKNOWN",
      summary: "CoinGecko token info could not be read, so nothing is claimed about this mint.",
      listedAs: null,
      issuerBacked: false,
      realOne: null,
      twins: [],
      rows: [],
    };
  }
  const issuer = isIssuerBacked(token.categories);
  const twins = input.twins ? twinViews(token, input.twins) : [];
  const sym = token.symbol || short(token.mint);
  const sameTicker = twins.filter((t) => t.match === "ticker").length;
  const rows: RealTokenRow[] = [];

  // 1. Identity.
  let identity: Identity;
  let realOne: TwinView | null = null;
  if (token.coingeckoCoinId) identity = "LISTED";
  else if ((realOne = twins.find((t) => t.listed && t.match === "ticker") ?? null)) identity = "TICKER_TAKEN";
  else if ((realOne = twins.find((t) => isBigger(t, token)) ?? null)) identity = "LOOKALIKE";
  else identity = "UNLISTED";

  rows.push(
    token.coingeckoCoinId
      ? { id: "listed", label: "Listed on CoinGecko", status: "ok", detail: `This mint is the Solana address of CoinGecko coin "${token.coingeckoCoinId}".` }
      : { id: "listed", label: "Listed on CoinGecko", status: "info", detail: "Not listed as a CoinGecko coin. Most new coins are not; it is a fact, not a verdict." },
  );

  // 2. Same ticker.
  if (!input.twins) {
    rows.push({ id: "ticker", label: "Same ticker elsewhere", status: "unknown", detail: "CoinGecko's pool search failed, so copies were not looked for." });
  } else if (identity === "TICKER_TAKEN" && realOne) {
    rows.push({
      id: "ticker",
      label: "Same ticker elsewhere",
      status: "fail",
      detail: `${realOne.symbol} (${short(realOne.mint)}) is the CoinGecko-listed "${realOne.coingeckoCoinId}"${
        realOne.lookAlike ? ", spelled with the same-looking letters" : ""
      }. This mint is a different token${realOne.reserveRatio ? ` with ${usdShort(token.totalReserveUsd ?? new D(0))} of liquidity against its ${usdShort(realOne.totalReserveUsd ?? new D(0))}` : ""}.`,
    });
  } else if (identity === "LOOKALIKE" && realOne) {
    rows.push({
      id: "ticker",
      label: "Same ticker elsewhere",
      status: "warn",
      detail: `A bigger token uses this ${realOne.match}: ${realOne.symbol} "${realOne.name}" (${short(realOne.mint)}) with ${usdShort(realOne.totalReserveUsd ?? new D(0))} of liquidity${
        realOne.reserveRatio ? `, ${ratioText(realOne.reserveRatio)} this one` : ""
      }. ${sameTicker > 1 ? `${sameTicker} tokens use this ticker in CoinGecko's search. ` : ""}${realOne.listed ? `It is CoinGecko's "${realOne.coingeckoCoinId}".` : "Neither is listed on CoinGecko."}`,
    });
  } else if (twins.some((t) => t.listed)) {
    const others = twins.filter((t) => t.listed);
    rows.push({
      id: "ticker",
      label: "Same ticker elsewhere",
      status: "info",
      detail: `Other CoinGecko-listed tokens share this ticker or name (another issuer or project): ${others
        .slice(0, 3)
        .map((t) => `${t.name} (${short(t.mint)})`)
        .join(", ")}. Check that the mint you trade is this one.`,
    });
  } else if (twins.length > 0) {
    rows.push({
      id: "ticker",
      label: "Same ticker elsewhere",
      status: identity === "LISTED" ? "info" : "ok",
      detail: `${twins.length} smaller unlisted token${twins.length === 1 ? "" : "s"} use${twins.length === 1 ? "s" : ""} this ticker${
        identity === "LISTED" ? " (copies of this one)" : ""
      }; none is listed or ${LOOKALIKE_MIN_RATIO}× bigger. ${input.searchedPools} pools searched.`,
    });
  } else {
    rows.push({
      id: "ticker",
      label: "Same ticker elsewhere",
      status: "ok",
      detail: `No other token with ticker ${sym} in CoinGecko's pool search (${input.searchedPools} pools searched).`,
    });
  }

  // 3. Honeypot.
  rows.push(
    token.isHoneypot === "yes"
      ? { id: "honeypot", label: "Can you sell it?", status: "fail", detail: "CoinGecko flags this token as a honeypot: buyers may be unable to sell." }
      : token.isHoneypot === "no"
        ? { id: "honeypot", label: "Can you sell it?", status: "ok", detail: "CoinGecko does not flag it as a honeypot." }
        : { id: "honeypot", label: "Can you sell it?", status: "unknown", detail: "CoinGecko has no honeypot result for this token." },
  );

  // 4–5. Authorities.
  const authority = (id: "mint" | "freeze", v: TriState, label: string, can: string, fixed: string): RealTokenRow =>
    v === "no"
      ? { id, label, status: "ok", detail: fixed }
      : v === "yes"
        ? issuer
          ? { id, label, status: "info", detail: `${can} Normal for an issuer-backed token (${token.categories.find((c) => ISSUER_RE.test(c))}).` }
          : { id, label, status: "warn", detail: can }
        : { id, label, status: "unknown", detail: "CoinGecko does not say." };
  rows.push(authority("mint", token.mintAuthority, "Mint authority", "Someone can still mint more of this token.", "Revoked: nobody can mint more."));
  rows.push(authority("freeze", token.freezeAuthority, "Freeze authority", "Someone can freeze holders' tokens.", "Revoked: nobody can freeze holders."));

  // 6. Holders.
  if (token.holdersCount === null && token.top10Pct === null) {
    rows.push({ id: "holders", label: "Holders", status: "unknown", detail: "CoinGecko has no holder data." });
  } else {
    const count = token.holdersCount !== null ? `${token.holdersCount.toLocaleString("en-US")} holders` : "holder count unknown";
    const top = token.top10Pct !== null ? `; top 10 hold ${token.top10Pct.toFixed(1)}%` : "";
    const concentrated = token.top10Pct !== null && token.top10Pct.gte(TOP10_WARN_PCT);
    const few = token.holdersCount !== null && token.holdersCount < FEW_HOLDERS;
    rows.push({
      id: "holders",
      label: "Holders",
      status: (concentrated || few) && !issuer ? "warn" : issuer && concentrated ? "info" : "ok",
      detail: `${count}${top}.${
        concentrated && !issuer ? " A few wallets can dump most of the supply." : few && !issuer ? ` Fewer than ${FEW_HOLDERS} holders.` : ""
      }${issuer && concentrated ? " Custody wallets of an issuer-backed token usually hold most of it." : ""}`,
    });
  }

  // 7. Creator's holding.
  if (token.devHoldingPct !== null) {
    const warn = token.devHoldingPct.gte(DEV_WARN_PCT) && !issuer;
    rows.push({
      id: "dev",
      label: "Creator holds",
      status: warn ? "warn" : "ok",
      detail: `The creator's address holds ${token.devHoldingPct.toFixed(2)}% of the supply.${warn ? " They can move the price alone." : ""}`,
    });
  }

  // 8. Pool age.
  if (!token.firstPoolAt) {
    rows.push({ id: "age", label: "Oldest pool", status: "unknown", detail: "CoinGecko gives no pool creation time." });
  } else {
    const hours = (Date.parse(input.now) - Date.parse(token.firstPoolAt)) / 3_600_000;
    const young = Number.isFinite(hours) && hours < YOUNG_POOL_HOURS;
    rows.push({
      id: "age",
      label: "Oldest pool",
      status: Number.isFinite(hours) ? (young ? "warn" : "ok") : "unknown",
      detail: young
        ? `Its first pool opened ${hours < 1 ? `${Math.max(0, Math.round(hours * 60))} min` : `${hours.toFixed(1)} h`} ago.`
        : `Its first pool opened ${token.firstPoolAt.slice(0, 10)}.`,
    });
  }

  // 9. CoinGecko's own score, for context only.
  if (token.gtScore !== null) {
    rows.push({
      id: "score",
      label: "GeckoTerminal score",
      status: "info",
      detail: `${Math.round(token.gtScore)}/100, CoinGecko's own composite of pool, transactions, creation, info and holders. Shown, not used in the verdict.`,
    });
  }

  const fails = rows.filter((r) => r.status === "fail").length;
  const warns = rows.filter((r) => r.status === "warn").length;
  const unknowns = rows.filter((r) => r.status === "unknown").length;
  const headline: Headline = fails > 0 ? "STOP" : warns > 0 ? "CAUTION" : "NO RED FLAGS FOUND";

  let summary: string;
  if (identity === "TICKER_TAKEN" && realOne) {
    summary = `This is not the CoinGecko-listed ${realOne.symbol}. If you meant ${realOne.symbol}, its mint is ${realOne.mint}.`;
  } else if (identity === "LISTED") {
    summary = `This mint is CoinGecko's "${token.coingeckoCoinId}".`;
  } else if (identity === "LOOKALIKE" && realOne) {
    summary = `Not listed on CoinGecko, and a token ${realOne.reserveRatio ? `${ratioText(realOne.reserveRatio)} bigger` : "with far more liquidity"} uses the same ${realOne.match}.`;
  } else {
    summary = `Not listed on CoinGecko; no bigger token with ticker ${sym} was found.`;
  }
  if (identity !== "TICKER_TAKEN" && fails > 0) summary += " A risk check failed (see below).";
  if (warns > 0) summary += ` ${warns} warning${warns === 1 ? "" : "s"} below.`;
  if (unknowns > 0) summary += ` ${unknowns} check${unknowns === 1 ? "" : "s"} had no data.`;

  return {
    mint: token.mint,
    symbol: token.symbol,
    name: token.name,
    identity,
    headline,
    summary,
    listedAs: token.coingeckoCoinId,
    issuerBacked: issuer,
    realOne: identity === "TICKER_TAKEN" || identity === "LOOKALIKE" ? realOne : null,
    twins,
    rows,
  };
}
