// The citrine cube: TenMon's gate. Six translucent faces in CSS 3D, an inner highlight and a soft glow.
import type { CSSProperties } from "react";

export function Cube({
  size,
  still = false,
  glow = true,
  rotate,
  tilt,
  style,
}: {
  size: number;
  still?: boolean;
  glow?: boolean;
  rotate?: string; // fixed orientation for still cubes, e.g. "rotateX(-30deg) rotateY(45deg)"
  tilt?: string; // live tilt from the pointer
  style?: CSSProperties;
}) {
  return (
    <div className="cubeWrap" style={{ ["--s" as string]: `${size}px`, ...style }} aria-hidden>
      {glow ? <div className="glow" /> : null}
      <div className="cubeTilt" style={tilt ? { transform: tilt } : undefined}>
        <div className={`cubeSpin ${still ? "still" : ""}`} style={still && rotate ? { transform: rotate } : undefined}>
          <div className="cube">
            <div className="f f1" />
            <div className="f f2" />
            <div className="f f3" />
            <div className="f f4" />
            <div className="f f5" />
            <div className="f f6" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Small flat-feeling cube for icons (still, no glow). */
export function CubeIcon({ size = 28 }: { size?: number }) {
  return <Cube size={size} still glow={false} rotate="rotateX(-32deg) rotateY(45deg)" />;
}
