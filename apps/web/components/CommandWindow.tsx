"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Asset } from "@/lib/assets";
import { published } from "@/lib/records";
import { CoinPreview } from "./CoinPreview";
import { Glyph } from "./Glyph";

const ADDR = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
type Item =
  | { kind: "coin"; asset: Asset; group: string; href: string }
  | { kind: "record"; record: (typeof published)[number]; group: string; href: string }
  | { kind: "addr"; address: string; group: string; href: string };

function matches(query: string, filter: string, board: Asset[], newest: Asset[]): Item[] {
  const text = query.trim();
  if (ADDR.test(text)) return [{ kind: "addr", address: text, group: "Solana address", href: `/token/${text}` }];
  const hit = (s: string) => s.toLowerCase().includes(text.toLowerCase());
  if (filter === "records") {
    return published.filter(r => hit(r.subject) || hit(r.label)).map(record => ({
      kind: "record", record, group: "Published records · 11 Dec 2026", href: `/verify/${record.signature}`,
    }));
  }

  const seen = new Set<string>();
  const out: Item[] = [];
  function add(list: Asset[], group: string) {
    for (const asset of list) {
      if (seen.has(asset.address) || !(hit(asset.symbol) || hit(asset.name))) continue;
      seen.add(asset.address);
      out.push({ kind: "coin", asset, group, href: `/pool/${asset.address}` });
    }
  }
  if (filter !== "newest") add(board, "Board · lowest cost first");
  if (filter !== "board") add(newest, "Newest pools");
  return out;
}

function Row({ item }: { item: Item }) {
  if (item.kind === "addr") return <><Glyph name="arrow" /> Check this address</>;
  if (item.kind === "record") return (
    <>
      <span className="aw-icon"><Glyph name={item.record.icon} /></span>
      <span className="nm">{item.record.subject}</span>
      <span className="rt2">{item.record.label} <Glyph name="arrow" size={15} /></span>
    </>
  );
  const { asset } = item;
  return (
    <>
      {asset.image ? <img src={asset.image} alt="" /> : <span className="ph">{asset.symbol.slice(0, 1)}</span>}
      <span className="nm">{asset.symbol}</span>
      <span className="rt2" title={`Computed estimates · RPC slot ${asset.slot} · correction assumed`}>
        <span className="cost">{asset.cost10}</span>
        <span className={`vb ${asset.verdict}`}>{asset.verdict}</span>
      </span>
    </>
  );
}

function Preview({ item }: { item: Item }) {
  if (item.kind === "coin") return <CoinPreview key={item.asset.address} asset={item.asset} />;
  if (item.kind === "addr") return (
    <div className="d-pad">
      <h3 className="d-title">Check this address</h3>
      <p className="d-addr mono">{item.address}</p>
      <a className="mbtn sm" href={item.href}>Open report <kbd>↵</kbd></a>
    </div>
  );
  const { record } = item;
  return (
    <div className="d-pad">
      <div className="d-head">
        <span className="aw-icon"><Glyph name={record.icon} size={24} /></span>
        <div className="d-name"><b>{record.subject}</b><span>{record.label}</span></div>
        <span className="d-date">11 Dec 2026</span>
      </div>
      <div className="d-eb">{record.metric}</div>
      <div className="d-big">{record.value}</div>
      <p className="d-text">{record.detail}</p>
      <div className="d-source">Solana devnet memo · exact as recorded · {record.signature.slice(0, 8)}…</div>
      <div className="d-actions">
        <a className="mbtn sm" href={item.href}>Re-run record <kbd>↵</kbd></a>
      </div>
    </div>
  );
}

export function CommandWindow({ board, newest, note, bad, action }: {
  board: Asset[];
  newest: Asset[];
  note: string | null;
  bad: boolean;
  action: (form: FormData) => Promise<void>;
}) {
  const live = board.length + newest.length > 0;
  const [filter, setFilter] = useState(live ? "all" : "records");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const items = useMemo(() => matches(q, filter, board, newest), [q, filter, board, newest]);
  const cur = items[sel];

  function search(text: string) {
    setQ(text);
    setSel(0);
  }

  // Keep keyboard navigation inside the list without scrolling the document.
  useEffect(() => {
    const box = list.current;
    const el = box?.querySelector<HTMLElement>(`[data-i="${sel}"]`);
    if (!box || !el) return;
    if (!sel) box.scrollTop = 0;
    else if (el.offsetTop < box.scrollTop) box.scrollTop = el.offsetTop - 8;
    else if (el.offsetTop + el.offsetHeight > box.scrollTop + box.clientHeight)
      box.scrollTop = el.offsetTop + el.offsetHeight - box.clientHeight + 8;
  }, [sel, items]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "/" || e.altKey || e.ctrlKey || e.metaKey || e.target instanceof HTMLInputElement) return;
      if ((e.target as Element)?.closest("textarea, select, [contenteditable]")) return;
      e.preventDefault();
      input.current?.focus({ preventScroll: true });
      input.current?.scrollIntoView({ block: "start" });
    }
    // An anchor may have been requested while the pool data was still streaming.
    const target = window.location.hash.slice(1);
    if (["check", "gate", "proof", "board", "api"].includes(target)) {
      document.getElementById(target)?.scrollIntoView({ block: "start" });
      if (target === "check") input.current?.focus({ preventScroll: true });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="aw">
      <form action={action} className="aw-bar" role="search" onSubmit={e => {
        e.preventDefault();
        if (cur) window.location.assign(cur.href);
      }}>
        <Glyph name="search" size={22} />
        <input
          id="check"
          ref={input}
          name="q"
          role="combobox"
          aria-expanded="true"
          aria-autocomplete="list"
          value={q}
          onChange={e => search(e.target.value)}
          onKeyDown={e => {
            if (e.key === "Escape") search("");
            if (!items.length || !["ArrowDown", "ArrowUp"].includes(e.key)) return;
            e.preventDefault();
            setSel(i => Math.max(0, Math.min(items.length - 1, i + (e.key === "ArrowDown" ? 1 : -1))));
          }}
          placeholder={filter === "records" ? "Find a record or paste an address" : "Search coin or address"}
          autoComplete="off"
          enterKeyHint="go"
          spellCheck={false}
          aria-label="Search or paste a token mint or PumpSwap pool address"
          aria-controls="aw-list"
          aria-activedescendant={cur ? `aw-${sel}` : undefined}
        />
        {q ? <button type="button" aria-label="Clear search" onClick={() => { search(""); input.current?.focus(); }}>×</button>
          : <kbd className="kbd">/</kbd>}
        {live && (
          <select aria-label="Search in" value={filter} onChange={e => { setFilter(e.target.value); search(""); }}>
            <option value="all">All pools</option>
            {board.length > 0 && <option value="board">Board</option>}
            {newest.length > 0 && <option value="newest">Newest</option>}
            <option value="records">Published</option>
          </select>
        )}
      </form>
      {bad && !q && <div className="aw-err" role="alert">That is not a Solana address.</div>}
      <div className={`aw-body ${cur?.kind ?? "empty"}`}>
        <div className="aw-list" id="aw-list" role="listbox" aria-label="Search results" ref={list}>
          {items.map((item, i) => (
            <div key={item.href}>
              {item.group !== items[i - 1]?.group && (
                <div className="aw-group">
                  {item.group}
                  {item.kind === "coin" && <span>+10% cost · $1k verdict</span>}
                </div>
              )}
              <a id={`aw-${i}`} data-i={i} role="option" aria-selected={i === sel} className="aw-row"
                tabIndex={-1} href={item.href} onMouseMove={() => { if (i !== sel) setSel(i); }}>
                <Row item={item} />
              </a>
            </div>
          ))}
        </div>
        {cur ? <div className="aw-detail" aria-live="polite"><Preview item={cur} /></div>
          : <div className="aw-empty" role="status">No matches. Try another name or paste a Solana mint or pool address.</div>}
      </div>
      <div className="aw-foot">
        <a href="https://www.coingecko.com/en/api">Data provided by CoinGecko</a>
        {cur && <span>Select <kbd className="kbd">↑↓</kbd> Open <kbd className="kbd">↵</kbd></span>}
      </div>
      {!live && <p className="aw-offline">Live pools unavailable. {note ?? "RPC or CoinGecko returned no usable data."}</p>}
    </div>
  );
}
