// A single bevelled arch repeated in depth. The soft light sits behind the
// sharp facets so the contour survives even at phone sizes.
export function HeroArt() {
  return (
    <svg className="hero-art" viewBox="0 0 820 680" aria-hidden>
      <defs>
        <linearGradient id="gate-face" gradientUnits="userSpaceOnUse" x1="30" y1="240" x2="465" y2="660">
          <stop stopColor="#07132b" />
          <stop offset=".2" stopColor="#123aa3" />
          <stop offset=".43" stopColor="#0065ff" />
          <stop offset=".68" stopColor="#052b90" />
          <stop offset="1" stopColor="#04070f" />
        </linearGradient>
        <linearGradient id="gate-glass" gradientUnits="userSpaceOnUse" x1="165" y1="500" x2="455" y2="336">
          <stop stopColor="#00061c" stopOpacity=".9" />
          <stop offset=".19" stopColor="#0347ff" stopOpacity=".65" />
          <stop offset=".3" stopColor="#75c1ff" />
          <stop offset=".32" stopColor="#1d64ff" />
          <stop offset=".58" stopColor="#021553" stopOpacity=".8" />
          <stop offset=".81" stopColor="#86d6ff" />
          <stop offset=".86" stopColor="#195aff" />
          <stop offset="1" stopColor="#000825" />
        </linearGradient>
        <linearGradient id="gate-rim">
          <stop stopColor="#0634a0" />
          <stop offset=".25" stopColor="#459aff" />
          <stop offset=".51" stopColor="#d1edff" />
          <stop offset=".7" stopColor="#167eff" />
          <stop offset="1" stopColor="#053fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="gate-edge" x2="0" y2="1">
          <stop stopColor="#001043" />
          <stop offset=".27" stopColor="#217cff" />
          <stop offset=".38" stopColor="#99dcff" />
          <stop offset=".57" stopColor="#144dee" />
          <stop offset=".93" stopColor="#010c38" />
        </linearGradient>
        <filter id="gate-bloom" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="24" />
        </filter>
        <filter id="gate-halo" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
        <pattern id="gate-grain" width="128" height="128" patternUnits="userSpaceOnUse">
          <filter id="gate-noise">
            <feTurbulence type="fractalNoise" baseFrequency=".72" numOctaves="3" stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <rect width="128" height="128" filter="url(#gate-noise)" />
        </pattern>
        <path id="gate-cut" d="M303 662 72 230 290 275 350 325 545 690H470L288 349 254 321 172 304 368 670Z" />
        <g id="gate-panel">
          <use href="#gate-cut" fill="url(#gate-face)" />
          <use href="#gate-cut" fill="url(#gate-glass)" opacity=".75" />
          <path d="M72 230 102 211 320 256 290 275Z" fill="url(#gate-rim)" />
          <path d="M290 275 320 256 380 306 350 325Z" fill="#6bbaff" />
          <path d="M350 325 380 306 575 671 545 690Z" fill="url(#gate-edge)" />
          <path d="M172 304 211 312 398 651 368 670Z" fill="url(#gate-edge)" />
          <path d="M72 230 290 275 350 325 545 690M172 304 254 321 288 349 470 690" fill="none" stroke="url(#gate-rim)" strokeWidth="1.5" />
          <path d="M102 211 320 256 380 306 575 671" fill="none" stroke="url(#gate-rim)" />
          <path d="M300 269 362 319 510 596" fill="none" stroke="#87caff" strokeWidth="5" filter="url(#gate-halo)" />
        </g>
      </defs>
      <g filter="url(#gate-bloom)" fill="#004dff">
        <use href="#gate-cut" x="200" y="-142" opacity=".4" />
        <use href="#gate-cut" x="99" y="-70" />
        <use href="#gate-cut" />
      </g>
      <use href="#gate-panel" x="300" y="-210" opacity=".16" />
      <use href="#gate-panel" x="200" y="-140" opacity=".46" />
      <use href="#gate-panel" x="100" y="-70" opacity=".88" />
      <use href="#gate-panel" />
      <rect width="100%" height="100%" fill="url(#gate-grain)" opacity=".28" style={{ mixBlendMode: "overlay" }} />
    </svg>
  );
}
