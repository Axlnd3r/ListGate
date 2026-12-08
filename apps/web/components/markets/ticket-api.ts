import type { Quote } from "@/lib/markets";

export type Side = Quote["side"];
export type Kind = Quote["kind"];
export interface Balances { sol: number; tusd: number; yes: number; no: number }

export async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...options });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || `Request failed (HTTP ${response.status}).`);
  return data as T;
}
export function post<T>(url: string, body: unknown) {
  return request<T>(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}
export function readBalances(pda: string, owner: string) {
  return request<Balances>(`/api/wallet?${new URLSearchParams({ pda, owner })}`);
}
export async function readQuote(pda: string, kind: Kind, side: Side, amount: string, signal?: AbortSignal) {
  const params = new URLSearchParams({ kind, side, amount });
  return (await request<{quote: Quote}>(`/api/markets/${pda}/quote?${params}`, { signal })).quote;
}
