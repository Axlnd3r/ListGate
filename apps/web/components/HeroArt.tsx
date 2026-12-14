// The hero's light: a gate drawn as two leaning beams and a lintel, blurred like light through haze,
// over a deep blue wash. Static on purpose (no particles, no drift); the page's only atmosphere.
export function HeroArt() {
  return (
    <div className="hero-art" aria-hidden>
      <svg viewBox="0 0 1440 980" preserveAspectRatio="xMidYMin slice">
        <defs>
          <radialGradient id="ha-wash" cx="720" cy="230" r="820" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="rgb(4,63,150)" stopOpacity="0.62" />
            <stop offset="0.42" stopColor="rgb(6,18,37)" stopOpacity="0.5" />
            <stop offset="1" stopColor="rgb(4,5,6)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="ha-beam" x1="0" y1="80" x2="0" y2="900" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#63a1ff" />
            <stop offset="0.45" stopColor="#143ca3" />
            <stop offset="1" stopColor="#02193b" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="ha-lintel" x1="380" y1="0" x2="1060" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#143ca3" stopOpacity="0" />
            <stop offset="0.5" stopColor="#63a1ff" />
            <stop offset="1" stopColor="#143ca3" stopOpacity="0" />
          </linearGradient>
          <filter id="ha-soft" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="38" />
          </filter>
          <filter id="ha-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
        </defs>
        <rect width="1440" height="980" fill="url(#ha-wash)" />
        <g filter="url(#ha-soft)" opacity="0.62">
          <polygon points="538,112 594,112 470,960 388,960" fill="url(#ha-beam)" />
          <polygon points="846,112 902,112 1052,960 970,960" fill="url(#ha-beam)" />
          <polygon points="360,70 1080,70 1052,128 388,128" fill="url(#ha-lintel)" />
        </g>
        <g filter="url(#ha-glow)" opacity="0.5">
          <polygon points="560,118 572,118 452,900 438,900" fill="url(#ha-beam)" />
          <polygon points="868,118 880,118 1002,900 988,900" fill="url(#ha-beam)" />
          <polygon points="420,92 1020,92 1012,104 428,104" fill="url(#ha-lintel)" />
        </g>
      </svg>
    </div>
  );
}
