import { Plus, SquaresFour } from "@phosphor-icons/react";
import type { Company } from "../types";

export function Mark({ company, size = 32, circle = false }: { company: Company; size?: number; circle?: boolean }) {
  if (company.logoDataUrl) {
    return <img className="mark" src={company.logoDataUrl} alt="" width={size} height={size} style={{ width: size, height: size }} />;
  }
  const letters = company.monogram.slice(0, 3);
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" style={{ width: size, height: size }}>
      {circle ? <circle cx="32" cy="32" r="32" fill={company.color} /> : <rect width="64" height="64" rx="14" fill={company.color} />}
      <text
        x="32"
        y="39"
        textAnchor="middle"
        fill="#f7f3ec"
        fontFamily="Newsreader, Georgia, serif"
        fontSize={letters.length > 2 ? 18 : 22}
      >
        {letters}
      </text>
    </svg>
  );
}

export function GroupMark({ size = 32 }: { size?: number }) {
  return (
    <span className="group-mark" style={{ width: size, height: size }} aria-hidden="true">
      <SquaresFour size={Math.round(size * 0.55)} weight="fill" color="#161412" />
    </span>
  );
}

export function PlusMark({ size = 32 }: { size?: number }) {
  return (
    <span className="plus-mark" style={{ width: size, height: size }} aria-hidden="true">
      <Plus size={Math.round(size * 0.5)} />
    </span>
  );
}
