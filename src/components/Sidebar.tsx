import { Buildings, Certificate, Laptop, List, SquaresFour, UsersThree, X } from "@phosphor-icons/react";
import { useState } from "react";
import { sortCompanies } from "../logic";
import { useRegister } from "../store";
import type { SessionUser } from "../session";
import type { View } from "../types";
import { GroupMark, Mark, PlusMark } from "./Mark";

const NAV: { id: View; label: string; icon: typeof SquaresFour }[] = [
  { id: "overview", label: "Overview", icon: SquaresFour },
  { id: "assets", label: "Assets", icon: Laptop },
  { id: "people", label: "People", icon: UsersThree },
  { id: "companies", label: "Companies", icon: Buildings },
  { id: "licenses", label: "Licenses", icon: Certificate },
];

type SidebarProps = {
  view: View;
  companyId: string;
  onView: (view: View) => void;
  onCompany: (id: string) => void;
  onHome: () => void;
  onAddCompany: () => void;
  onExport: () => void;
  onImportFile: (file: File) => void;
  onReset: () => void;
  user: SessionUser;
  onSignOut: () => void;
};

export function Sidebar({ view, companyId, onView, onCompany, onHome, onAddCompany, onExport, onImportFile, onReset, user, onSignOut }: SidebarProps) {
  const { companies, assets, storageError } = useRegister();
  const ordered = sortCompanies(companies);
  const [toolsOpen, setToolsOpen] = useState(false);

  return (
    <div className="shell">
    <aside className="sidebar">
      <div className="side-top">
        <button type="button" className="brand" onClick={onHome}>
          <span className="brand-mark">RI</span>
          <span>
            <strong>Reglo</strong>
            <small>Tech desk</small>
          </span>
        </button>
        <nav className="nav" aria-label="Desk">
          {NAV.map((item) => {
            const Icon = item.icon;
            return (
              <button key={item.id} type="button" className={view === item.id ? "active" : undefined} aria-current={view === item.id ? "page" : undefined} onClick={() => onView(item.id)}>
                <Icon size={18} />
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="side-scroll">
        <p className="side-label">Companies</p>
        <div className="company-block">
          <button type="button" className={companyId === "all" ? "co active" : "co"} onClick={() => onCompany("all")}>
            <GroupMark />
            <span>
              <strong>All companies</strong>
              <small>{companies.length} on the register</small>
            </span>
          </button>
          {ordered.map((company) => {
            const count = assets.filter((asset) => asset.companyId === company.id).length;
            return (
              <button key={company.id} type="button" className={companyId === company.id ? "co active" : "co"} onClick={() => onCompany(company.id)} title={company.name}>
                <Mark company={company} />
                <span>
                  <strong>{company.shortName}</strong>
                  <small>{company.isParent ? `Parent · ${count} devices` : `${count} devices`}</small>
                </span>
              </button>
            );
          })}
          <button type="button" className="co" onClick={onAddCompany}>
            <PlusMark />
            <span>
              <strong>Add company</strong>
              <small>Name and logo</small>
            </span>
          </button>
        </div>
        <div className="mobile-company">
          <select aria-label="Company" value={companyId} onChange={(event) => onCompany(event.target.value)}>
            <option value="all">All companies</option>
            {ordered.map((company) => (
              <option key={company.id} value={company.id}>
                {company.shortName}
              </option>
            ))}
          </select>
          <button type="button" className="btn" onClick={onAddCompany}>
            Add
          </button>
        </div>
      </div>

      <div className="side-tools">
        <p className={storageError ? "side-note warn" : "side-note"}>{storageError ?? "Saved to the register."}</p>
        <button type="button" onClick={onExport}>
          Export register
        </button>
        <label>
          Import register
          <input
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) onImportFile(file);
            }}
          />
        </label>
        <button type="button" onClick={onReset}>
          Restore sample
        </button>
      </div>
      <div className="side-account">
        <p className="side-note">{user.email}<br />Super admin</p>
        <button type="button" className="log-out" onClick={onSignOut}>
          Log out
        </button>
      </div>
    </aside>

    <header className="phone-bar">
      <button type="button" className="brand" onClick={onHome}>
        <span className="brand-mark">RI</span>
        <span>
          <strong>Reglo</strong>
        </span>
      </button>
      <select aria-label="Company" value={companyId} onChange={(event) => onCompany(event.target.value)}>
        <option value="all">All companies</option>
        {ordered.map((company) => (
          <option key={company.id} value={company.id}>
            {company.shortName}
          </option>
        ))}
      </select>
      <button type="button" className="phone-menu" aria-label="Register tools" onClick={() => setToolsOpen(true)}>
        <List size={18} />
      </button>
    </header>

    <nav className="tab-bar" aria-label="Desk">
      {NAV.map((item) => {
        const Icon = item.icon;
        return (
          <button key={item.id} type="button" className={view === item.id ? "active" : undefined} aria-current={view === item.id ? "page" : undefined} onClick={() => onView(item.id)}>
            <Icon size={20} />
            {item.label}
          </button>
        );
      })}
    </nav>

    {toolsOpen && (
      <div className="phone-sheet">
        <button type="button" className="backdrop" aria-label="Close tools" onClick={() => setToolsOpen(false)} />
        <div className="phone-sheet-card" role="dialog" aria-modal="true" aria-labelledby="phone-tools-title">
          <div className="phone-sheet-head">
            <h2 id="phone-tools-title">Register</h2>
            <button type="button" className="icon-btn" aria-label="Close" onClick={() => setToolsOpen(false)}>
              <X size={18} />
            </button>
          </div>
          <p className={storageError ? "help warn-copy" : "help"}>{storageError ?? "Saved to the register."}</p>
          <button
            type="button"
            className="btn ghost"
            onClick={() => {
              onExport();
              setToolsOpen(false);
            }}
          >
            Export register
          </button>
          <label className="btn ghost">
            Import register
            <input
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) onImportFile(file);
                setToolsOpen(false);
              }}
            />
          </label>
          <button
            type="button"
            className="btn ghost"
            onClick={() => {
              setToolsOpen(false);
              onAddCompany();
            }}
          >
            Add company
          </button>
          <button
            type="button"
            className="btn danger"
            onClick={() => {
              setToolsOpen(false);
              onReset();
            }}
          >
            Restore sample
          </button>
          <button type="button" className="btn ghost" onClick={() => { setToolsOpen(false); onSignOut(); }}>
            Log out
          </button>
        </div>
      </div>
    )}
    </div>
  );
}
