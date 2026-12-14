// The hero's atmosphere, in two parts and static on purpose (no particles, no drift):
//  - HeroArt: a deep blue wash behind the whole hero;
//  - GateLight: a gate drawn as two leaning beams and a lintel, blurred like light through haze. It sits in the
//    hero's right column, so at any width it frames the live numbers placed inside it.
export function HeroArt() {
  return (
    <div className="hero-art" aria-hidden>
      <svg viewBox="0 0 1440 980" preserveAspectRatio="xMaxYMin slice">
        <defs>
          <radialGradient id="ha-wash" cx="1080" cy="300" r="780" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="rgb(4,63,150)" stopOpacity="0.55" />
            <stop offset="0.45" stopColor="rgb(6,18,37)" stopOpacity="0.45" />
            <stop offset="1" stopColor="rgb(4,5,6)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1440" height="980" fill="url(#ha-wash)" />
      </svg>
    </div>
  );
}

export function GateLight() {
  return (
    <svg className="gate-light" viewBox="0 0 720 900" aria-hidden>
      <defs>
        <linearGradient id="gl-beam" x1="0" y1="60" x2="0" y2="880" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#63a1ff" />
          <stop offset="0.5" stopColor="#143ca3" />
          <stop offset="1" stopColor="#02193b" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="gl-lintel" x1="20" y1="0" x2="700" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#143ca3" stopOpacity="0" />
          <stop offset="0.5" stopColor="#63a1ff" />
          <stop offset="1" stopColor="#143ca3" stopOpacity="0" />
        </linearGradient>
        <filter id="gl-soft" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="30" />
        </filter>
        <filter id="gl-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3.5" />
        </filter>
      </defs>
      <g filter="url(#gl-soft)" opacity="0.7">
        <polygon points="186,82 238,82 120,900 44,900" fill="url(#gl-beam)" />
        <polygon points="482,82 534,82 676,900 600,900" fill="url(#gl-beam)" />
        <polygon points="20,40 700,40 676,94 44,94" fill="url(#gl-lintel)" />
      </g>
      <g filter="url(#gl-glow)" opacity="0.6">
        <polygon points="206,88 217,88 104,860 92,860" fill="url(#gl-beam)" />
        <polygon points="503,88 514,88 628,860 616,860" fill="url(#gl-beam)" />
        <polygon points="76,62 644,62 637,73 83,73" fill="url(#gl-lintel)" />
      </g>
    </svg>
  );
}
