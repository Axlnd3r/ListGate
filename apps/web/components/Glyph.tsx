// Line glyphs drawn for ListGate on a 24 px grid, 1.5 px strokes, round caps. Each one shows the idea it
// labels (four attack paths fanning out, oracle samples around a median, a memo with its hash, a re-run
// loop, a stopwatch, a refusal) instead of a stock icon.
const P = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export type GlyphName = "paths" | "oracle" | "memo" | "rerun" | "clock" | "refuse" | "search" | "arrow" | "external" | "solana";

export function Glyph({ name, size = 20 }: { name: GlyphName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      {name === "paths" && (
        <g {...P}>
          <circle cx="4.5" cy="12" r="1.75" />
          <path d="M6.25 12H9.5" />
          <path d="M9.5 12C12 12 12.5 5 16 5h2.5M9.5 12c2.5 0 3-3 6.5-3h2.5M9.5 12c2.5 0 3 3 6.5 3h2.5M9.5 12C12 12 12.5 19 16 19h2.5" />
        </g>
      )}
      {name === "oracle" && (
        <g {...P}>
          <path d="M4 20h16" />
          <path d="M6 17v-5M9.5 17V8M13 17v-7M16.5 17v-9.5M20 17v-4" />
          <path d="M3.5 10.5h17" strokeDasharray="1.5 2.5" />
        </g>
      )}
      {name === "memo" && (
        <g {...P}>
          <path d="M6.5 3.5h8l3 3v14h-11z" />
          <path d="M14.5 3.5v3h3" />
          <path d="M10.4 10.5l-.8 6M13.4 10.5l-.8 6M9 12.4h5.5M8.6 14.6h5.5" />
        </g>
      )}
      {name === "rerun" && (
        <g {...P}>
          <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
          <path d="M19.5 4.5v3.7h-3.7" />
          <path d="M9.5 12.2l1.8 1.8 3.4-3.6" />
        </g>
      )}
      {name === "clock" && (
        <g {...P}>
          <circle cx="12" cy="13.5" r="7" />
          <path d="M10 3.5h4M12 3.5v3M12 13.5V9.8M17.4 7.6l1.3-1.3" />
        </g>
      )}
      {name === "refuse" && (
        <g {...P}>
          <circle cx="12" cy="12" r="8" />
          <path d="M6.4 17.6L17.6 6.4" />
        </g>
      )}
      {name === "search" && (
        <g {...P}>
          <circle cx="10.5" cy="10.5" r="6" />
          <path d="M15 15l5 5" />
        </g>
      )}
      {name === "external" && <path {...P} d="M5 19 18 6M6 6h12v12" />}
      {name === "solana" && <path fill="currentColor" d="M5 3h17l-4 4H1zM1 10h17l4 4H5zM5 17h17l-4 4H1z" />}
      {name === "arrow" && (
        <g {...P}>
          <path d="M5 12h13M13 7l5 5-5 5" />
        </g>
      )}
    </svg>
  );
}
