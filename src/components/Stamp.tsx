import type { ReactNode } from "react";
import type { Tone } from "../logic";

export function Stamp({ tone, children }: { tone: Tone; children: ReactNode }) {
  if (children === "—" || children === "") return <span className="dash">—</span>;
  return <span className={`stamp tone-${tone}`}>{children}</span>;
}
