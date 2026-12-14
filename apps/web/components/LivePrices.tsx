"use client";
// "Token prices" widget: the board's coins with a live spot price (on-chain reserves, every 8 s)
// and CoinGecko's 24 h change. A changed price flashes blue (up) or gray (down). Rows open the coin's page.
import { useEffect, useRef, useState } from "react";
import { fmtPrice } from "./LiveChart";

export interface PriceRow {
  address: string;
  symbol: string;
  image: string | null;
  price: number;
  change24h: number | null;
}

export function LivePrices({ rows }: { rows: PriceRow[] }) {
  const [prices, setPrices] = useState<Record<string, number>>(() => Object.fromEntries(rows.map((r) => [r.address, r.price])));
  const [flash, setFlash] = useState<Record<string, "up" | "dn" | undefined>>({});
  const last = useRef(prices);

  useEffect(() => {
    let alive = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    rows.forEach((r, i) => {
      const poll = async () => {
        try {
          const res = await fetch(`/api/price?pool=${r.address}`, { cache: "no-store" });
          const j = (await res.json()) as { price?: number };
          if (!alive || !res.ok || !j.price) return;
          const prev = last.current[r.address];
          if (prev !== undefined && j.price !== prev) {
            const dir = j.price > prev ? "up" : "dn";
            setFlash((f) => ({ ...f, [r.address]: dir }));
            timers.push(setTimeout(() => alive && setFlash((f) => ({ ...f, [r.address]: undefined })), 900));
          }
          last.current = { ...last.current, [r.address]: j.price };
          setPrices(last.current);
        } catch {
          /* keep the last price */
        }
      };
      timers.push(setTimeout(() => {
        void poll();
        const t = setInterval(poll, 8000);
        timers.push(t as unknown as ReturnType<typeof setTimeout>);
      }, 600 + i * 450));
    });
    return () => {
      alive = false;
      timers.forEach((t) => {
        clearTimeout(t);
        clearInterval(t as unknown as ReturnType<typeof setInterval>);
      });
    };
  }, [rows]);

  return (
    <div className="pricesw">
      {rows.map((r) => {
        const ch = r.change24h;
        return (
          <a key={r.address} href={`/pool/${r.address}`} className={flash[r.address] ? `fl-${flash[r.address]}` : ""}>
            {r.image ? <img src={r.image} alt="" /> : <span className="ph" />}
            <span className="nm">{r.symbol}</span>
            <span className="pr-rt">
              {ch !== null ? (
                <span className={`ch ${ch >= 0 ? "up" : "dn"}`}>
                  {ch >= 0 ? "↗" : "↘"}
                  {Math.abs(ch).toFixed(2)}%
                </span>
              ) : null}
              <span className="px">{fmtPrice(prices[r.address] ?? r.price)}</span>
            </span>
          </a>
        );
      })}
    </div>
  );
}
