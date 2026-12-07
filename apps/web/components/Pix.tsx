// Pixel glyphs (Codex-style brand seeds). Arrow: a 3×3 pixel play mark.
export function Pix() {
  return (
    <span className="px3" aria-hidden>
      {[1, 0, 0, 0, 1, 1, 1, 0, 0].map((on, i) => (
        <i key={i} className={on ? "on" : ""} />
      ))}
    </span>
  );
}

/** The accent (red) primary button: a dark square with the pixel arrow, then the label. */
export function CitrineButton({ href, children, type }: { href?: string; children: React.ReactNode; type?: "submit" }) {
  const inner = (
    <>
      <span className="sq">
        <Pix />
      </span>
      <span className="tx">{children}</span>
    </>
  );
  return href ? (
    <a className="cbtn" href={href}>
      {inner}
    </a>
  ) : (
    <button className="cbtn" type={type ?? "button"}>
      {inner}
    </button>
  );
}
