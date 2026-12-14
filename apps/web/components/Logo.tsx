// The same three gates appear in the favicon and the homepage artwork.
export function LogoMark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className="mark">
      <path fill="#236aff" d="M16 2h12l4 4v16l-5 3V8l-1-1H11z"/>
      <path fill="#529cff" d="M9 8h12l4 4v14l-5 3V14l-1-1H4z"/>
      <path fill="#8ac6ff" d="M1 15h13l4 4v11h-5v-9l-1-1H6v10H1z"/>
    </svg>
  );
}

export function Logo({ size = 24 }: { size?: number }) {
  return (
    <span className="brand">
      <LogoMark size={size} />
      <span>ListGate</span>
    </span>
  );
}
