import { MagnifyingGlass, X } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { useRegister } from "../store";
import type { License } from "../types";

type LicensesProps = {
  onCreate: () => void;
  onEdit: (license: License) => void;
  onDelete: (license: License) => void;
};

function groupName(category: string) {
  return category.trim() || "Other";
}

export function Licenses({ onCreate, onEdit, onDelete }: LicensesProps) {
  const { licenses } = useRegister();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const groups = useMemo(() => {
    const names: string[] = [];
    for (const license of licenses) {
      const name = groupName(license.category);
      if (!names.includes(name)) names.push(name);
    }
    return names;
  }, [licenses]);
  const needle = query.trim().toLowerCase();
  const shown = licenses.filter((license) => {
    if (category !== "all" && groupName(license.category) !== category) return false;
    if (!needle) return true;
    return [license.holder, license.category, license.plan, license.seats, license.amount, license.expiresOn, license.card].join(" ").toLowerCase().includes(needle);
  });
  const sections = groups
    .map((name) => ({ name, rows: shown.filter((license) => groupName(license.category) === name) }))
    .filter((section) => section.rows.length > 0);

  return (
    <div>
      <header className="page-head">
        <div>
          <p className="kicker">Subscriptions</p>
          <h1>Tech licenses</h1>
          <p className="page-sub">Zoho Books, People, Adobe, and the other subscriptions, with the plan, amount, expiry, and card.</p>
        </div>
        <button type="button" className="btn" onClick={onCreate}>
          Add license
        </button>
      </header>

      <div className="toolbar">
        <label className="search">
          <MagnifyingGlass size={16} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search company, plan, card" aria-label="Search licenses" />
          {query && (
            <button type="button" className="icon-btn" aria-label="Clear search" onClick={() => setQuery("")}>
              <X size={14} />
            </button>
          )}
        </label>
        <span className="count-line">{shown.length} shown</span>
      </div>

      <div className="segment" role="group" aria-label="License category">
        <button type="button" className={category === "all" ? "on" : undefined} onClick={() => setCategory("all")}>
          All
        </button>
        {groups.map((name) => (
          <button key={name} type="button" className={category === name ? "on" : undefined} onClick={() => setCategory(name)}>
            {name}
          </button>
        ))}
      </div>

      {sections.length === 0 ? (
        <div className="empty">
          <h2>{licenses.length === 0 ? "No licenses yet" : "Nothing matches"}</h2>
          <p>{licenses.length === 0 ? "Add a subscription with its plan, amount, and expiry." : "Clear the search, or choose another category."}</p>
          {licenses.length === 0 ? (
            <button type="button" className="btn" onClick={onCreate}>
              Add license
            </button>
          ) : (
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setQuery("");
                setCategory("all");
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="license-list">
          {sections.map((section) => (
            <section key={section.name}>
              <h2>{section.name}</h2>
              <ul>
                {section.rows.map((license) => (
                  <li key={license.id} className="license-card">
                    <button type="button" className="license-open" onClick={() => onEdit(license)}>
                      <span className="license-holder">{license.holder}</span>
                      <span className="license-plan">{license.plan || "No plan"}</span>
                      <span className="license-facts">
                        <span>
                          <span className="staff-label">User licence</span>
                          <span>{license.seats || "—"}</span>
                        </span>
                        <span>
                          <span className="staff-label">Amount</span>
                          <span className="num">{license.amount || "—"}</span>
                        </span>
                        <span>
                          <span className="staff-label">Expire date</span>
                          <span>{license.expiresOn || "—"}</span>
                        </span>
                        <span>
                          <span className="staff-label">Card</span>
                          <span>{license.card || "—"}</span>
                        </span>
                      </span>
                    </button>
                    <button type="button" className="text-btn danger license-delete" onClick={() => onDelete(license)}>
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
