import type { Decimal, Sourced } from "@tenmon/core";

export type Fmt = "usd" | "bps" | "plain" | "token" | "sec" | "pct";

export function fmt(v: Decimal, f: Fmt): string {
  if (f === "bps") return `${v.toFixed(0)} bps`;
  if (f === "pct") return `${v.div(100).toSignificantDigits(4).toFixed()}%`;
  if (f === "sec") return `${v.toFixed()} s`;
  if (f === "usd") {
    const a = v.abs();
    if (a.gte(1000)) return `$${Number(v.toFixed(0)).toLocaleString("en-US")}`;
    if (a.gte(1)) return `$${v.toFixed(2)}`;
    if (a.isZero()) return "$0";
    return `$${v.toSignificantDigits(4).toFixed()}`;
  }
  if (f === "token") {
    return v.gte(1000) ? Number(v.toFixed(0)).toLocaleString("en-US") : v.toSignificantDigits(8).toFixed();
  }
  return v.toSignificantDigits(8).toFixed();
}

/** Every displayed number carries source, time or slot, and exactness (AGENTS rule 2). */
export function SourcedNumber({ s, f = "plain", text }: { s: Sourced<Decimal> | Sourced<number>; f?: Fmt; text?: string }) {
  const value = typeof s.value === "number" ? null : s.value;
  const shown = text ?? (value ? fmt(value, f) : String(s.value));
  const when = s.slot !== undefined ? `slot ${s.slot}` : s.at;
  const title = [`source: ${s.source}`, `exactness: ${s.exactness}`, `at: ${s.at}`, s.slot !== undefined ? `slot: ${s.slot}` : "", s.note ?? ""]
    .filter(Boolean)
    .join("\n");
  return (
    <span data-source={s.source} data-at={when} data-exactness={s.exactness} title={title}>
      {shown}
      <span className={`chip ${s.exactness}`}>
        {s.source} · {s.exactness}
      </span>
    </span>
  );
}

/** A number computed by TenMon from labeled inputs; shows the worst input label. */
export function Computed({ v, f, exactness, at }: { v: Decimal; f: Fmt; exactness: string; at: string }) {
  return (
    <span data-source="computed" data-at={at} data-exactness={exactness} title={`computed from labeled inputs\nworst input exactness: ${exactness}`}>
      {fmt(v, f)}
    </span>
  );
}
