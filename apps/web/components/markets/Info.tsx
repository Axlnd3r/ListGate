"use client";

import { useId, type ReactNode } from "react";

export function Info({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  return <span className="mx-info">
    <button type="button" popoverTarget={id} aria-label={label}><span aria-hidden="true">i</span></button>
    <span id={id} popover="auto" className="mx-pop">{children}</span>
  </span>;
}
