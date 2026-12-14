"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Glyph } from "./Glyph";
import { Logo } from "./Logo";

const links = [
  ["Board", "/#board"],
  ["Simulator", "/simulate"],
  ["Markets", "/markets"],
  ["Verify", "/verify"],
  ["Measured", "/measured"],
  ["Refusals", "/refusals"],
  ["API", "/#api"],
  ["Judges", "/judges"],
];

export function Navigation() {
  const path = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const node = menu.current!;
    function closeOutside(e: Event) {
      if (!node.contains(e.target as Node)) node.open = false;
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape" && node.open) {
        node.open = false;
        node.querySelector("summary")?.focus();
      }
    }
    document.addEventListener("click", closeOutside);
    document.addEventListener("focusin", closeOutside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("click", closeOutside);
      document.removeEventListener("focusin", closeOutside);
      document.removeEventListener("keydown", escape);
    };
  }, []);

  const pages = links.map(([label, href]) => (
    <a key={href} href={href} aria-current={path === href || path.startsWith(href + "/") ? "page" : undefined}>
      {label}
    </a>
  ));
  return (
    <header className="top">
      <nav className="navbar" aria-label="Main">
        <a href="/" aria-label="ListGate home"><Logo size={28} /></a>
        <div className="navlinks">{pages}</div>
        <a className="source" href="https://github.com/Axlnd3r/ListGate">GitHub <Glyph name="external" size={14} /></a>
        <a className="mbtn sm" href="/#check"><Glyph name="search" size={17} /> Check a coin</a>
        <details className="nav-menu" ref={menu}>
          <summary aria-label="Navigation menu">
            <svg viewBox="0 0 20 20" width="20" height="20" stroke="currentColor" aria-hidden>
              <path d="M2 7h16M2 13h16" strokeWidth="1.5" />
            </svg>
          </summary>
          <div className="navlinks" onClick={() => { menu.current!.open = false; }}>
            {pages}
            <a href="/cases/dec-8">Case study</a>
            <a href="https://github.com/Axlnd3r/ListGate">GitHub <Glyph name="external" size={14} /></a>
          </div>
        </details>
      </nav>
    </header>
  );
}
