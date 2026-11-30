import { MagnifyingGlass, X } from "@phosphor-icons/react";
import { useState } from "react";
import { antivirusView, CATEGORY_LABEL, coverageView, groupAssets, indexById, plural, specLine } from "../logic";
import { useRegister } from "../store";
import type { Asset, Person } from "../types";
import { Mark } from "../components/Mark";
import { Stamp } from "../components/Stamp";

type PeopleProps = {
  companyId: string;
  onCreate: () => void;
  onEdit: (person: Person) => void;
  onDelete: (person: Person) => void;
  onEditAsset: (asset: Asset) => void;
  onAddDevice: (person: Person) => void;
};

export function People({ companyId, onCreate, onEdit, onDelete, onEditAsset, onAddDevice }: PeopleProps) {
  const { companies, people, assets } = useRegister();
  const [query, setQuery] = useState("");
  const active = companies.find((company) => company.id === companyId) ?? null;
  const companiesById = indexById(companies);
  const needle = query.trim().toLowerCase();
  const scoped = (active ? people.filter((person) => person.companyId === active.id) : people)
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .filter((person) => {
      if (!needle) return true;
      const owned = assets.filter((asset) => asset.personId === person.id);
      const haystack = [person.name, person.designation, ...owned.flatMap((asset) => [asset.assetTag, asset.name, asset.serial])].join(" ").toLowerCase();
      return haystack.includes(needle);
    });

  return (
    <div>
      <header className="page-head">
        <div>
          <p className="kicker">{active ? active.shortName : "All companies"}</p>
          <h1>People</h1>
          <p className="page-sub">Each person, and the laptop, mouse, phone, charger, and serial they hold right now.</p>
        </div>
        <button type="button" className="btn" onClick={onCreate}>
          Add person
        </button>
      </header>

      <div className="toolbar">
        <label className="search">
          <MagnifyingGlass size={16} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search a person, tag, or serial" aria-label="Search people" />
          {query && (
            <button type="button" className="icon-btn" aria-label="Clear search" onClick={() => setQuery("")}>
              <X size={14} />
            </button>
          )}
        </label>
        <span className="count-line">{scoped.length} staff</span>
      </div>

      {scoped.length === 0 ? (
        <div className="empty">
          <h2>{needle ? "Nobody matches" : "No people yet"}</h2>
          <p>{needle ? "Try a name, an asset tag, or a serial number." : "Add the staff who hold company devices."}</p>
          {!needle && (
            <button type="button" className="btn" onClick={onCreate}>
              Add person
            </button>
          )}
        </div>
      ) : (
        <div className="dossiers">
          {scoped.map((person) => {
            const company = companiesById.get(person.companyId);
            const owned = assets.filter((asset) => asset.personId === person.id);
            const sets = groupAssets(owned.slice().sort((a, b) => a.assetTag.localeCompare(b.assetTag)));
            return (
              <article key={person.id} className="dossier">
                <header className="dossier-head">
                  <div className="co-inline">
                    {company && <Mark company={company} size={36} />}
                    <div>
                      <h3>{person.name}</h3>
                      <p className="muted">
                        {person.designation || "Staff"}
                        {company ? ` · ${company.shortName}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="row-actions">
                    <button type="button" className="text-btn" onClick={() => onEdit(person)}>
                      Edit
                    </button>
                    <button type="button" className="text-btn danger" onClick={() => onDelete(person)}>
                      Delete
                    </button>
                  </div>
                </header>
                {owned.length === 0 ? (
                  <p className="muted">Nothing assigned.</p>
                ) : (
                  <ul className="kit">
                    {sets.map((group) => (
                      <li key={group[0].assetTag} className="kit-set">
                        <div className="tag kit-set-tag">{group[0].assetTag}</div>
                        {group.map((asset) => {
                          const cover = coverageView(asset);
                          const virus = antivirusView(asset);
                          const spec = specLine(asset);
                          return (
                            <button key={asset.id} type="button" className="kit-row" onClick={() => onEditAsset(asset)}>
                              <em>{CATEGORY_LABEL[asset.category]}</em>
                              <span className="kit-copy">
                                <strong className="device-name">{asset.name}</strong>
                                <span className="muted">{asset.serial ? asset.serial : "No serial"}</span>
                                {spec && <span className="muted">{spec}</span>}
                                {asset.category === "laptop" && (
                                  <span className="stamps left">
                                    <Stamp tone={cover.tone}>{cover.label}</Stamp>
                                    <Stamp tone={virus.tone}>{virus.label === "Installed" ? "Quick Heal" : "Quick Heal missing"}</Stamp>
                                  </span>
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </li>
                    ))}
                  </ul>
                )}
                <div className="card-actions">
                  <button type="button" className="text-btn" onClick={() => onAddDevice(person)}>
                    Add device
                  </button>
                  <span className="muted">{plural(owned.length, "device")}</span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
