"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { MarketCard } from "@/lib/markets-home";

export function Countdown({ market, fixture, short }: { market: MarketCard; fixture?: boolean; short?: boolean }) {
  const { secondsLeft, end, status } = market;
  const [left, setLeft] = useState(secondsLeft);
  const router = useRouter();
  useEffect(() => {
    setLeft(secondsLeft);
    if (fixture || status === "resolved") return;
    if (status === "awaiting") {
      const timer = setInterval(() => router.refresh(), 30_000);
      return () => clearInterval(timer);
    }
    const update = () => setLeft(Math.max(0, end - Math.floor(Date.now() / 1000)));
    update();
    const interval = setInterval(update, 1000);
    const refresh = setTimeout(() => router.refresh(), Math.max(0, end * 1000 - Date.now()) + 1000);
    return () => { clearInterval(interval); clearTimeout(refresh); };
  }, [end, status, secondsLeft, fixture, router]);
  if (status !== "open" || left <= 0) return <>Ended</>;
  if (short) return <>{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</>;
  return <>{Math.floor(left / 60)}m {String(left % 60).padStart(2, "0")}s left</>;
}
