"use client";

import { useState } from "react";

export function CoinAvatar({ image, symbol }: { image: string | null; symbol: string }) {
  const [loaded, setLoaded] = useState<string | null>(null);
  return <span className="mx-avatar" aria-hidden="true">
    {Array.from(symbol).slice(0, 2).join("")}
    {image && <img key={image} alt="" src={image} loading="lazy" data-loaded={loaded === image}
      ref={node => { if (node?.complete && node.naturalWidth > 0) setLoaded(image); }}
      onLoad={() => setLoaded(image)} onError={() => setLoaded(null)}/>}
  </span>;
}
