"use client";

import { useEffect, useState } from "react";
import type { Quote } from "@/lib/markets";
import { readQuote, type Kind, type Side } from "./ticket-api";

export function useQuote(pda: string, kind: Kind, side: Side, amount: string, active: boolean, revision: number) {
  const [result, setResult] = useState<{ key: string; quote?: Quote; error?: string }>();
  const key = [pda, kind, side, amount, revision].join("/");
  useEffect(() => {
    if (!active || !Number.isFinite(Number(amount)) || Number(amount) <= 0) return;
    const controller = new AbortController();
    let timer = setTimeout(load, 250);
    async function load() {
      setResult({ key });
      try {
        const quote = await readQuote(pda, kind, side, amount, controller.signal);
        if (controller.signal.aborted) return;
        setResult({ key, quote });
        timer = setTimeout(load, Math.max(250, quote.expiresAt * 1000 - Date.now()));
      } catch (err) {
        if (!controller.signal.aborted) setResult({ key, error: (err as Error).message });
      }
    }
    return () => { controller.abort(); clearTimeout(timer); };
  }, [pda, kind, side, amount, active, key]);
  return active && result?.key === key ? result : undefined;
}
