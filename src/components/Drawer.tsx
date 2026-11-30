import { X } from "@phosphor-icons/react";
import type { ReactNode } from "react";

export function Drawer({ kicker, title, onClose, centered = false, children }: { kicker: string; title: string; onClose: () => void; centered?: boolean; children: ReactNode }) {
  return (
    <div className={centered ? "overlay center-overlay" : "overlay"}>
      <button type="button" className="backdrop" aria-label="Close panel" onClick={onClose} />
      <aside className={centered ? "drawer drawer-center" : "drawer"} role="dialog" aria-modal="true" aria-labelledby="drawer-title">
        <div className="drawer-head">
          <div>
            <p className="kicker">{kicker}</p>
            <h2 id="drawer-title">{title}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {children}
      </aside>
    </div>
  );
}
