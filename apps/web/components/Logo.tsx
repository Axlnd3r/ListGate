// ListGate mark: a keycap holding a gate. Two posts and a straight lintel (no curved roof, so it does
// not read as TenMon's torii), and two list rows passing through the opening: a list, gated.
export function LogoMark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className="mark">
      <rect x="0.5" y="0.5" width="31" height="31" rx="8" fill="#0b0d11" stroke="rgba(255,255,255,0.14)" />
      <rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="none" stroke="rgba(255,255,255,0.05)" />
      <rect x="6.5" y="8" width="19" height="2.6" rx="0.6" fill="#63a1ff" />
      <rect x="9.6" y="10.6" width="2.6" height="13.4" rx="0.4" fill="#63a1ff" />
      <rect x="19.8" y="10.6" width="2.6" height="13.4" rx="0.4" fill="#63a1ff" />
      <rect x="13.9" y="15" width="4.2" height="1.6" rx="0.4" fill="#63a1ff" opacity="0.6" />
      <rect x="13.9" y="19" width="3" height="1.6" rx="0.4" fill="#63a1ff" opacity="0.35" />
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
