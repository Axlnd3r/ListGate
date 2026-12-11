import { parseMemo } from "@tenmon/core";

export const CASE_START = Date.parse("2026-12-08T00:00:00Z") / 1000;
export const CASE_SYMBOLS = ["Btqshld", "AINEX"] as const;
export interface RawMemo { text: string; signature: string; time: number }
export interface CaseEvent extends RawMemo { prefix: string; fields: Record<string, string> }
export interface CaseMarket { sym: string; pda: string; pool: string; open: CaseEvent; events: CaseEvent[] }

const followups = new Set(["tenmon:flag:v1", "tenmon:flag:v2", "tenmon:resolve:v1", "tenmon:resolve:v2", "tenmon:noresolve:v1"]);

export function buildTimelines(records: RawMemo[]): CaseMarket[] {
  // Preserve ledger order within a second. The reader supplies oldest-first records.
  const events: CaseEvent[] = [];
  const seen = new Set<string>();
  for (const row of records) {
    const memo = parseMemo(row.text);
    if (!memo || seen.has(row.signature)) continue;
    seen.add(row.signature);
    events.push({ ...row, ...memo });
  }
  events.sort((a, b) => a.time - b.time);
  const markets = new Map<string, CaseMarket>();
  for (const e of events) {
    const { pda, pool, sym } = e.fields;
    if (!pda) continue;
    if (e.prefix === "tenmon:market:v1" && e.time >= CASE_START && e.time < CASE_START + 86400 &&
        pool && sym && CASE_SYMBOLS.some(s => s === sym)) {
      if (!markets.has(pda)) markets.set(pda, { sym, pda, pool, open: e, events: [e] });
    } else if (followups.has(e.prefix)) {
      markets.get(pda)?.events.push(e);
    }
  }
  return [...markets.values()];
}
