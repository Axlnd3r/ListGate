"use client";
export default function MarketsError({ reset }: { reset: () => void }) {
  return <div className="mx-panel" role="alert"><h2>Market data unavailable</h2><p>The market read failed.</p><button onClick={reset}>Retry read</button></div>;
}
