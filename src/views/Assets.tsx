import { MagnifyingGlass, X } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { antivirusView, CATEGORY_LABEL, CATEGORY_ORDER, coverageView, filterAssets, groupAssets, indexById, sortAssets, sortCompanies, specLine, type AssetFilters } from "../logic";
import { useRegister } from "../store";
import type { Asset, Company, Person } from "../types";
import { GroupMark, Mark } from "../components/Mark";
import { Stamp } from "../components/Stamp";

type AssetsProps = {
  companyId: string;
  filters: AssetFilters;
  setFilters: (filters: AssetFilters) => void;
  onCompany: (id: string) => void;
  onCreate: () => void;
  onEdit: (asset: Asset) => void;
  onDelete: (group: Asset[]) => void;
};

export function Assets({ companyId, filters, setFilters, onCompany, onCreate, onEdit, onDelete }: AssetsProps) {
  const { companies, people, assets } = useRegister();
  const [openTag, setOpenTag] = useState<string | null>(null);
  const active = companies.find((company) => company.id === companyId) ?? null;
  const scoped = active ? assets.filter((asset) => asset.companyId === active.id) : assets;
  const peopleById = indexById(people);
  const companiesById = indexById(companies);
  const filtered = sortAssets(filterAssets(scoped, people, filters), peopleById, "person", "asc");
  const groups = groupAssets(filtered);
  const narrowed = Boolean(filters.q || filters.category !== "all" || filters.coverage !== "all" || filters.antivirus !== "all");
  const openGroup = openTag ? groups.find((group) => group[0]?.assetTag === openTag) ?? null : null;

  useEffect(() => {
    if (!openTag) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpenTag(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openTag]);

  return (
    <div>
      <header className="page-head">
        <div>
          <p className="kicker">{active ? active.shortName : "All companies"}</p>
          <h1>Assets</h1>
          <p className="page-sub">Each card is one staff set. Open it for the tag, devices, serials, and the rest of the record.</p>
        </div>
        <button type="button" className="btn" onClick={onCreate}>
          Add device
        </button>
      </header>

      <div className="logo-filters" role="group" aria-label="Filter by company">
        <button type="button" className={companyId === "all" ? "logo-filter on" : "logo-filter"} onClick={() => onCompany("all")} aria-pressed={companyId === "all"}>
          <GroupMark size={76} />
          <span>All</span>
        </button>
        {sortCompanies(companies).map((company) => (
          <button
            key={company.id}
            type="button"
            className={companyId === company.id ? "logo-filter on" : "logo-filter"}
            onClick={() => onCompany(company.id)}
            aria-pressed={companyId === company.id}
            title={company.name}
          >
            <Mark company={company} size={76} circle />
            <span>{company.shortName}</span>
          </button>
        ))}
      </div>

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
        <span className="count-line">{groups.length} shown</span>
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

      {groups.length === 0 ? (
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
        <div className="staff-grid">
          {groups.map((group) => {
            const lead = group.find((item) => item.category === "laptop") ?? group[0];
            const laptop = group.find((item) => item.category === "laptop");
            const person = lead.personId ? peopleById.get(lead.personId) : undefined;
            const mail = group.find((item) => item.email)?.email ?? "";
            const cover = laptop ? coverageView(laptop) : null;
            const virus = laptop ? antivirusView(laptop) : null;
            return (
              <button key={lead.assetTag} type="button" className="staff-card" onClick={() => setOpenTag(lead.assetTag)}>
                <span className="staff-label">Staff</span>
                <span className="staff-name">{person?.name ?? "In stock"}</span>
                <span className="staff-label">Mail ID</span>
                <span className={mail ? "staff-mail" : "muted"}>{mail || "Not recorded"}</span>
                <span className="staff-pair">
                  <span>
                    <span className="staff-label">AMC</span>
                    {cover ? <Stamp tone={cover.tone}>{cover.label}</Stamp> : <span className="muted">No laptop</span>}
                  </span>
                  <span>
                    <span className="staff-label">Quick Heal</span>
                    {virus ? (
                      <Stamp tone={virus.tone}>{virus.label === "Installed" ? "Installed" : "Missing"}</Stamp>
                    ) : (
                      <span className="muted">No laptop</span>
                    )}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
      {openGroup && (
        <SetDetail
          group={openGroup}
          person={openGroup[0].personId ? peopleById.get(openGroup[0].personId) : undefined}
          company={companiesById.get(openGroup[0].companyId)}
          onClose={() => setOpenTag(null)}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      )}
    </div>
  );
}

function SetDetail({
  group,
  person,
  company,
  onClose,
  onEdit,
  onDelete,
}: {
  group: Asset[];
  person: Person | undefined;
  company: Company | undefined;
  onClose: () => void;
  onEdit: (asset: Asset) => void;
  onDelete: (group: Asset[]) => void;
}) {
  const lead = group.find((item) => item.category === "laptop") ?? group[0];
  const mail = group.find((item) => item.email)?.email ?? "";
  const password = group.find((item) => item.password)?.password ?? "";

  return (
    <div className="confirm-wrap">
      <button type="button" className="backdrop" aria-label="Close details" onClick={onClose} />
      <div className="detail-card" role="dialog" aria-modal="true" aria-labelledby="set-title">
        <div className="detail-head">
          <div>
            <p className="kicker">{company?.shortName ?? "Register"}</p>
            <h2 id="set-title">{person?.name ?? "In stock"}</h2>
            <p className="muted">{person?.designation || (person ? "Staff" : "Not with a person")}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <dl className="detail-facts">
          <div>
            <dt>Mail ID</dt>
            <dd>{mail || "Not recorded"}</dd>
          </div>
          <div>
            <dt>Password</dt>
            <dd>{password || "Not recorded"}</dd>
          </div>
          <div>
            <dt>Asset tag</dt>
            <dd className="tag">{lead.assetTag}</dd>
          </div>
          <div>
            <dt>Company</dt>
            <dd>
              {company ? (
                <span className="co-inline">
                  <Mark company={company} size={18} />
                  {company.name}
                </span>
              ) : (
                "—"
              )}
            </dd>
          </div>
        </dl>

        <ul className="detail-devices">
          {group.map((asset) => {
            const spec = specLine(asset);
            const cover = coverageView(asset);
            const virus = antivirusView(asset);
            return (
              <li key={asset.id}>
                <span className="set-kind">{CATEGORY_LABEL[asset.category]}</span>
                <span className="set-main">
                  <span className="device-name">{asset.name}</span>
                  <span className={asset.serial ? "tag" : "muted"}>{asset.serial || "No serial"}</span>
                  {spec && <span className="muted">{spec}</span>}
                  {asset.category === "laptop" && (
                    <span className="stamps left">
                      <Stamp tone={cover.tone}>{cover.label}</Stamp>
                      <Stamp tone={virus.tone}>{virus.label === "Installed" ? "Quick Heal installed" : "Quick Heal missing"}</Stamp>
                    </span>
                  )}
                  {asset.coverRef && <span className="muted">{asset.coverRef}</span>}
                  {asset.notes && <span className="muted">{asset.notes}</span>}
                </span>
              </li>
            );
          })}
        </ul>

        <div className="detail-actions">
          <button type="button" className="btn danger" onClick={() => onDelete(group)}>
            Delete
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              onClose();
              onEdit(lead);
            }}
          >
            Edit
          </button>
        </div>
      </div>
    </div>
  );
}
