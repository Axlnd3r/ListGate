"use client";
// The home page's command window: type a ticker to filter the live board and the newest pools, or paste a
// mint or pool address. ↑ ↓ move, ↵ opens, "/" focuses. Without JavaScript the form still posts the
// address to the server, which redirects to the token page.
import { useEffect, useMemo, useRef, useState } from "react";
import type { Asset } from "@/lib/assets";
import { VERDICT_WORD } from "@/lib/assets";
import { Glyph } from "./Glyph";
import { LogoMark } from "./Logo";

const ADDR = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
type Item = { kind: "coin"; a: Asset; group: "board" | "new" } | { kind: "addr"; q: string };
const GROUP = { board: "Board · cheapest to fake first", new: "Newest pools" } as const;

export function CommandWindow({
  board,
  newest,
  slot,
  note,
  bad,
  action,
}: {
  board: Asset[];
  newest: Asset[];
  slot: number;
  note: string | null;
  bad: boolean;
  action: (form: FormData) => Promise<void>;
}) {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const items = useMemo<Item[]>(() => {
    const t = q.trim();
    if (ADDR.test(t)) return [{ kind: "addr", q: t }];
    const s = t.toLowerCase();
    const hit = (a: Asset) => !s || a.symbol.toLowerCase().includes(s) || a.name.toLowerCase().includes(s);
    const seen = new Set<string>();
    const out: Item[] = [];
    for (const a of board.filter(hit)) {
      seen.add(a.address);
      out.push({ kind: "coin", a, group: "board" });
    }
    for (const a of newest.filter(hit)) if (!seen.has(a.address)) out.push({ kind: "coin", a, group: "new" });
    return out;
  }, [q, board, newest]);

  useEffect(() => setSel(0), [q]);
  // Keep the selected row visible by scrolling the list box only (scrollIntoView would also scroll the page).
  useEffect(() => {
    const box = list.current;
    const el = box?.querySelector<HTMLElement>(`[data-i="${sel}"]`);
    if (!box || !el) return;
    if (el.offsetTop < box.scrollTop) box.scrollTop = el.offsetTop - 8;
    else if (el.offsetTop + el.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = el.offsetTop + el.offsetHeight - box.clientHeight + 8;
  }, [sel]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key === "/" && t?.tagName !== "INPUT" && t?.tagName !== "TEXTAREA") {
        e.preventDefault();
        input.current?.focus();
      }
    };
    // "Check a coin" links point at #check: arriving there puts the cursor in the search box.
    const onHash = () => {
      if (window.location.hash === "#check") input.current?.focus({ preventScroll: true });
    };
    onHash();
    window.addEventListener("keydown", onKey);
    window.addEventListener("hashchange", onHash);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("hashchange", onHash);
    };
  }, []);

  const hrefOf = (it: Item) => (it.kind === "coin" ? `/pool/${it.a.address}` : `/token/${it.q}`);

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSel((i) => Math.min(items.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSel((i) => Math.max(0, i - 1));
    } else if (e.key === "Escape") {
      setQ("");
    } else if (e.key === "Enter") {
      const it = items[sel];
      if (it) {
        e.preventDefault();
        window.location.href = hrefOf(it);
      }
      // No match: the form posts the text, and the server answers "not a Solana address".
    }
  }

  let lastGroup: string | null = null;
  return (
    <div className="cw" id="check">
      <form action={action} className="cw-bar" role="search">
        <Glyph name="search" size={18} />
        <input
          ref={input}
          name="q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Search a coin or paste an address"
          autoComplete="off"
          spellCheck={false}
          aria-label="Search a coin, or paste a token mint or PumpSwap pool address"
          aria-controls="cw-list"
          aria-activedescendant={items[sel] ? `cw-${sel}` : undefined}
        />
        <span className="kbd" title="Press / to search">/</span>
      </form>
      {bad ? <div className="cw-err">That is not a Solana address.</div> : null}
      <div className="cw-list" id="cw-list" role="listbox" ref={list}>
        {items.length === 0 ? (
          <div className="cw-empty">
            {board.length + newest.length === 0
              ? `The board could not be loaded${note ? `: ${note.replace(/\.$/, "")}` : " (RPC or CoinGecko failed)"}. No numbers are shown. Paste an address above.`
              : "No coin on the board matches. Paste a token mint or pool address to check any coin."}
          </div>
        ) : (
          items.map((it, i) => {
            const head = it.kind === "coin" && it.group !== lastGroup ? GROUP[it.group] : null;
            if (it.kind === "coin") lastGroup = it.group;
            return (
              <div key={it.kind === "coin" ? `${it.group}-${it.a.address}` : it.q}>
                {head ? <div className="cw-group">{head}</div> : null}
                <a
                  id={`cw-${i}`}
                  data-i={i}
                  role="option"
                  aria-selected={i === sel}
                  className={`cw-row${i === sel ? " on" : ""}`}
                  href={hrefOf(it)}
                  onMouseMove={() => i !== sel && setSel(i)}
                >
                  {it.kind === "addr" ? (
                    <>
                      <span className="ph" style={{ display: "grid", placeItems: "center", color: "var(--dim)" }}>
                        <Glyph name="arrow" size={14} />
                      </span>
                      <span className="nm">Check this address</span>
                      <span className="sub2 mono">
                        {it.q.slice(0, 6)}…{it.q.slice(-6)}
                      </span>
                    </>
                  ) : (
                    <>
                      {it.a.image ? <img src={it.a.image} alt="" /> : <span className="ph" />}
                      <span className="nm">{it.a.symbol}</span>
                      <span className="sub2">{it.a.name}</span>
                      <span className="rt2">
                        <span className="cost">
                          <em>+10% costs </em>
                          {it.a.cost10}
                        </span>
                        <span className={`vb ${it.a.verdict}`}>{VERDICT_WORD[it.a.verdict]}</span>
                      </span>
                    </>
                  )}
                </a>
              </div>
            );
          })
        )}
      </div>
      <div className="cw-foot">
        <span className="l">
          <LogoMark size={16} />
          {slot ? <span>slot {slot.toLocaleString("en-US")}</span> : <span>no slot read</span>}
          <span className="hide-xs">· $1,000 market · keeper median</span>
        </span>
        <span className="r">
          <span className="hide-xs">Select</span>
          <span className="kbd hide-xs">↑↓</span>
          <span>Open</span>
          <span className="kbd">↵</span>
        </span>
      </div>
    </div>
  );
}
