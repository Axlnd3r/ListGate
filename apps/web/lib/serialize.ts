// JSON view of a report: Decimal → string, bigint → string, every Sourced label kept.
import { D } from "@tenmon/core";

export function toJson(x: unknown): unknown {
  if (x === null || x === undefined) return x ?? null;
  if (D.isDecimal(x)) return (x as InstanceType<typeof D>).toFixed();
  if (typeof x === "bigint") return x.toString();
  if (Array.isArray(x)) return x.map(toJson);
  if (typeof x === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(x as Record<string, unknown>)) {
      if (v !== undefined) out[k] = toJson(v);
    }
    return out;
  }
  return x;
}
