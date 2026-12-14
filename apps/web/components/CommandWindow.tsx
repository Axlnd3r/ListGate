"use client";
// The home page's app window: a list (the live board and the newest pools, filtered as you type) and a
// detail pane for the selected coin. Paste a mint or pool address to check any coin. ↑ ↓ move, ↵ opens,
// "/" focuses. Without JavaScript the form still posts the address to the server.
import { useEffect, useMemo, useRef, useState } from "react";
import type { Asset } from "@/lib/assets";
import { VERDICT_WORD } from "@/lib/assets";
import { Glyph } from "./Glyph";
import { LogoMark } from "./Logo";

const ADDR = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
type Item = { kind: "coin"; a: Asset; group: "board" | "new" } | { kind: "addr"; q: string };
const GROUP = { board: "Board · cheapest to fake first", new: "Newest pools" } as const;

function age(iso: string | null, now: number | null): string {
  if (!iso || now === null) return "—";
  const s = Math.max(0, (now - Date.parse(iso)) / 1000);
  if (!Number.isFinite(s)) return "—";
  if (s < 3600) return `${Math.round(s / 60)} min`;
  if (s < 86400) return `${Math.round(s / 3600)} h`;
  return `${Math.round(s / 86400)} d`;
}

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
  const [now, setNow] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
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
  useEffect(() => setNow(Date.now()), []);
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
  const cur = items[sel];

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSel((i) => Math.min(items.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSel((i) => Math.max(0, i - 1));
    } else if (e.key === "Escape") {
      setQ("");
    } else if (e.key === "Enter" && cur) {
      e.preventDefault();
      window.location.href = hrefOf(cur);
    }
    // No match: the form posts the text, and the server answers "not a Solana address".
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      /* clipboard blocked: nothing to do */
    }
  }

  let lastGroup: string | null = null;
  return (
    <div className="aw" id="check">
      <form action={action} className="aw-bar" role="search">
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
          aria-controls="aw-list"
          aria-activedescendant={cur ? `aw-${sel}` : undefined}
        />
        <span className="kbd" title="Press / to search">/</span>
      </form>
      {bad ? <div className="aw-err">That is not a Solana address.</div> : null}
      <div className="aw-body">
        <div className="aw-list" id="aw-list" role="listbox" ref={list}>
          {items.length === 0 ? (
            <div className="aw-empty">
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
                  {head ? <div className="aw-group">{head}</div> : null}
                  <a
                    id={`aw-${i}`}
                    data-i={i}
                    role="option"
                    aria-selected={i === sel}
                    className={`aw-row${i === sel ? " on" : ""}`}
                    href={hrefOf(it)}
                    onMouseMove={() => i !== sel && setSel(i)}
                  >
                    {it.kind === "addr" ? (
                      <>
                        <span className="ph glyph">
                          <Glyph name="arrow" size={14} />
                        </span>
                        <span className="nm">Check this address</span>
                      </>
                    ) : (
                      <>
                        {it.a.image ? <img src={it.a.image} alt="" /> : <span className="ph" />}
                        <span className="nm">{it.a.symbol}</span>
                        <span className="rt2">
                          <span className="cost">{it.a.cost10}</span>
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

        <div className="aw-detail" aria-live="polite">
          {!cur ? (
            <div className="aw-empty">Select a coin to see its numbers.</div>
          ) : cur.kind === "addr" ? (
            <div className="d-pad">
              <div className="d-eb">Any Solana coin</div>
              <h3 className="d-title">Check this address</h3>
              <p className="d-text">
                ListGate opens the token&apos;s pools, or the pool&apos;s report if this is a PumpSwap pool: every attack path, a
                verdict for your size and a live chart.
              </p>
              <p className="d-addr mono">{cur.q}</p>
              <div className="d-actions">
                <a className="mbtn sm" href={hrefOf(cur)}>
                  Open <kbd>↵</kbd>
                </a>
              </div>
            </div>
          ) : (
            <div className="d-pad">
              <div className="d-head">
                {cur.a.image ? <img src={cur.a.image} alt="" /> : <span className="ph" />}
                <div className="d-name">
                  <b>{cur.a.symbol}</b>
                  <span>{cur.a.name}</span>
                </div>
                <span className={`vb ${cur.a.verdict}`}>{VERDICT_WORD[cur.a.verdict]}</span>
              </div>
              <div className="d-eb">To fake a +10% move, bots correcting</div>
              <div className="d-big">{cur.a.cost10}</div>
              <div className="d-meter" aria-hidden>
                <i style={{ width: `${Math.max(1.5, Math.min(100, (cur.a.ratio10 / 4) * 100))}%` }} />
                <b />
              </div>
              <div className="d-cap">
                <span>{cur.a.ratio10.toFixed(1)}× the $100 a $1,000 market pays</span>
                <span>3× passes</span>
              </div>
              <dl className="d-kv">
                <div>
                  <dt>Low case, nobody corrects</dt>
                  <dd>{cur.a.cost10Low}</dd>
                </div>
                <div>
                  <dt>Largest safe market</dt>
                  <dd>{cur.a.maxSafe}</dd>
                </div>
                <div>
                  <dt>Quote depth (on-chain)</dt>
                  <dd>{cur.a.depth}</dd>
                </div>
                <div>
                  <dt>24 h volume (CoinGecko)</dt>
                  <dd>{cur.a.volume}</dd>
                </div>
                <div>
                  <dt>Pool age</dt>
                  <dd>{age(cur.a.createdAt, now)}</dd>
                </div>
                <div>
                  <dt>Pool</dt>
                  <dd className="mono">
                    {cur.a.address.slice(0, 4)}…{cur.a.address.slice(-4)}
                  </dd>
                </div>
              </dl>
              <div className="d-actions">
                <a className="mbtn sm" href={hrefOf(cur)}>
                  Open report <kbd>↵</kbd>
                </a>
                <button type="button" className="btn ghost" onClick={() => copy(cur.a.address)}>
                  {copied ? "Copied" : "Copy pool address"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      <div className="aw-foot">
        <span className="l">
          <LogoMark size={16} />
          {slot ? <span>slot {slot.toLocaleString("en-US")}</span> : <span>no slot read</span>}
          <span className="hide-xs">· $1,000 market · keeper median · Data provided by CoinGecko</span>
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
