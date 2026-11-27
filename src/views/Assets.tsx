import { MagnifyingGlass, X } from "@phosphor-icons/react";
import { useState } from "react";
import { antivirusView, CATEGORY_LABEL, CATEGORY_ORDER, coverageView, filterAssets, indexById, sortAssets, specLine, type AssetFilters, type SortDir, type SortKey } from "../logic";
import { useRegister } from "../store";
import type { Asset } from "../types";
import { Mark } from "../components/Mark";
import { Stamp } from "../components/Stamp";

type AssetsProps = {
  companyId: string;
  filters: AssetFilters;
  setFilters: (filters: AssetFilters) => void;
  onCreate: () => void;
  onEdit: (asset: Asset) => void;
  onDelete: (asset: Asset) => void;
};

export function Assets({ companyId, filters, setFilters, onCreate, onEdit, onDelete }: AssetsProps) {
  const { companies, people, assets } = useRegister();
  const [sortKey, setSortKey] = useState<SortKey>("updated");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const active = companies.find((company) => company.id === companyId) ?? null;
  const scoped = active ? assets.filter((asset) => asset.companyId === active.id) : assets;
  const peopleById = indexById(people);
  const companiesById = indexById(companies);
  const filtered = sortAssets(filterAssets(scoped, people, filters), peopleById, sortKey, sortDir);
  const narrowed = Boolean(filters.q || filters.category !== "all" || filters.coverage !== "all" || filters.antivirus !== "all");

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setSortDir(key === "updated" ? "desc" : "asc");
  }

  function ariaSort(key: SortKey): "ascending" | "descending" | "none" {
    if (sortKey !== key) return "none";
    return sortDir === "asc" ? "ascending" : "descending";
  }

  function mark(key: SortKey) {
    if (sortKey !== key) return "";
    return sortDir === "asc" ? " ↑" : " ↓";
  }

  return (
    <div>
      <header className="page-head">
        <div>
          <p className="kicker">{active ? active.shortName : "All companies"}</p>
          <h1>Assets</h1>
          <p className="page-sub">Staff, asset tag, and the device they hold. Laptops also keep spec, AMC or brand warranty, and Quick Heal.</p>
        </div>
        <button type="button" className="btn" onClick={onCreate}>
          Add device
        </button>
      </header>

      <div className="toolbar">
        <label className="search">
          <MagnifyingGlass size={16} />
          <input
            value={filters.q}
            onChange={(event) => setFilters({ ...filters, q: event.target.value })}
            placeholder="Search tag, person, serial, device"
            aria-label="Search devices"
          />
          {filters.q && (
            <button type="button" className="icon-btn" aria-label="Clear search" onClick={() => setFilters({ ...filters, q: "" })}>
              <X size={14} />
            </button>
          )}
        </label>
        <select aria-label="Cover" value={filters.coverage} onChange={(event) => setFilters({ ...filters, coverage: event.target.value as AssetFilters["coverage"] })}>
          <option value="all">Any cover</option>
          <option value="amc">On AMC</option>
          <option value="warranty">On warranty</option>
          <option value="ended">Cover ended</option>
          <option value="none">No cover</option>
        </select>
        <select aria-label="Quick Heal" value={filters.antivirus} onChange={(event) => setFilters({ ...filters, antivirus: event.target.value as AssetFilters["antivirus"] })}>
          <option value="all">Any Quick Heal</option>
          <option value="installed">Quick Heal installed</option>
          <option value="missing">Quick Heal missing</option>
        </select>
        <span className="count-line">{filtered.length} shown</span>
      </div>

      <div className="segment" role="group" aria-label="Device type">
        <button type="button" className={filters.category === "all" ? "on" : undefined} onClick={() => setFilters({ ...filters, category: "all" })}>
          All
        </button>
        {CATEGORY_ORDER.map((category) => (
          <button key={category} type="button" className={filters.category === category ? "on" : undefined} onClick={() => setFilters({ ...filters, category })}>
            {CATEGORY_LABEL[category]}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="empty">
          <h2>{narrowed ? "Nothing matches" : "No devices yet"}</h2>
          <p>{narrowed ? "Clear a filter, or search a tag, a name, or a serial." : "Add a laptop, mouse, phone, charger, or anything else the staff hold."}</p>
          {narrowed ? (
            <button type="button" className="btn ghost" onClick={() => setFilters({ q: "", category: "all", coverage: "all", antivirus: "all" })}>
              Clear filters
            </button>
          ) : (
            <button type="button" className="btn" onClick={onCreate}>
              Add device
            </button>
          )}
        </div>
      ) : (
        <>
        <div className="panel table-wrap desk-table">
          <table>
            <thead>
              <tr>
                <th aria-sort={ariaSort("tag")}>
                  <button type="button" className="sort" onClick={() => toggleSort("tag")}>
                    Tag{mark("tag")}
                  </button>
                </th>
                <th aria-sort={ariaSort("name")}>
                  <button type="button" className="sort" onClick={() => toggleSort("name")}>
                    Device{mark("name")}
                  </button>
                </th>
                <th aria-sort={ariaSort("person")}>
                  <button type="button" className="sort" onClick={() => toggleSort("person")}>
                    Person{mark("person")}
                  </button>
                </th>
                {!active && <th>Company</th>}
                <th>Serial</th>
                <th>Cover</th>
                <th>Quick Heal</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((asset) => {
                const company = companiesById.get(asset.companyId);
                const person = asset.personId ? peopleById.get(asset.personId) : undefined;
                const cover = coverageView(asset);
                const virus = antivirusView(asset);
                const spec = specLine(asset);
                return (
                  <tr key={asset.id}>
                    <td className="tag">{asset.assetTag}</td>
                    <td>
                      <div className="device-name">{asset.name}</div>
                      <div className="muted">
                        {CATEGORY_LABEL[asset.category]}
                        {spec ? ` · ${spec}` : ""}
                      </div>
                    </td>
                    <td>
                      {person ? (
                        <>
                          <div className="device-name">{person.name}</div>
                          <div className="muted">{person.designation}</div>
                        </>
                      ) : (
                        <div className="muted">In stock</div>
                      )}
                    </td>
                    {!active && (
                      <td>
                        {company ? (
                          <span className="co-inline">
                            <Mark company={company} size={22} />
                            {company.shortName}
                          </span>
                        ) : (
                          <span className="dash">—</span>
                        )}
                      </td>
                    )}
                    <td>{asset.serial ? <span className="tag">{asset.serial}</span> : <span className="muted">No serial</span>}</td>
                    <td>
                      <Stamp tone={cover.tone}>{cover.short}</Stamp>
                    </td>
                    <td>
                      <Stamp tone={virus.tone}>{virus.label}</Stamp>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button type="button" className="text-btn" onClick={() => onEdit(asset)}>
                          Edit
                        </button>
                        <button type="button" className="text-btn danger" onClick={() => onDelete(asset)}>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="phone-list">
          {filtered.map((asset) => {
            const company = companiesById.get(asset.companyId);
            const person = asset.personId ? peopleById.get(asset.personId) : undefined;
            const cover = coverageView(asset);
            const virus = antivirusView(asset);
            const spec = specLine(asset);
            return (
              <article key={asset.id} className="asset-card">
                <div className="asset-card-top">
                  {company && <Mark company={company} size={36} />}
                  <div>
                    <div className="tag">{asset.assetTag}</div>
                    <div className="device-name">{asset.name}</div>
                    <div className="muted">
                      {CATEGORY_LABEL[asset.category]}
                      {spec ? ` · ${spec}` : ""}
                    </div>
                  </div>
                </div>
                <div className="muted">{person ? `${person.name}${person.designation ? ` · ${person.designation}` : ""}` : "In stock"}</div>
                <div className="muted">{asset.serial ? asset.serial : "No serial"}</div>
                {asset.category === "laptop" && (
                  <div className="stamps left">
                    <Stamp tone={cover.tone}>{cover.short}</Stamp>
                    <Stamp tone={virus.tone}>{virus.label === "Installed" ? "Quick Heal" : "Quick Heal missing"}</Stamp>
                  </div>
                )}
                <div className="row-actions">
                  <button type="button" className="text-btn" onClick={() => onEdit(asset)}>
                    Edit
                  </button>
                  <button type="button" className="text-btn danger" onClick={() => onDelete(asset)}>
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
        </>
      )}
    </div>
  );
}
