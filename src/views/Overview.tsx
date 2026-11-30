import { attentionAssets, CATEGORY_LABEL, CATEGORY_ORDER, coverageView, groupAssets, holderName, indexById, plural, sortCompanies, specLine, summarize, type AssetFilters } from "../logic";
import { useRegister } from "../store";
import type { Asset, Category } from "../types";
import { Mark } from "../components/Mark";
import { Stamp } from "../components/Stamp";

type OverviewProps = {
  companyId: string;
  onSelectCompany: (id: string) => void;
  onOpenAssets: (filters: AssetFilters) => void;
  onOpenPeople: () => void;
  onCreateAsset: () => void;
  onCreatePerson: () => void;
  onEditAsset: (asset: Asset) => void;
};

export function Overview({ companyId, onSelectCompany, onOpenAssets, onOpenPeople, onCreateAsset, onCreatePerson, onEditAsset }: OverviewProps) {
  const { companies, people, assets } = useRegister();
  const active = companies.find((company) => company.id === companyId) ?? null;
  const scopedAssets = active ? assets.filter((asset) => asset.companyId === active.id) : assets;
  const scopedPeople = active ? people.filter((person) => person.companyId === active.id) : people;
  const stats = summarize(scopedAssets, scopedPeople);
  const peopleById = indexById(people);
  const companiesById = indexById(companies);
  const attention = attentionAssets(scopedAssets);
  const recent = groupAssets(scopedAssets.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))).slice(0, 6);

  return (
    <div>
      <header className="hero">
        <div>
          <p className="kicker">{active ? (active.isParent ? "Parent company" : "Group company") : "Reglo group"}</p>
          <div className="title-row">
            {active && <Mark company={active} size={56} />}
            <h1>{active ? active.name : "Technology register"}</h1>
          </div>
        </div>
        <div>
          <div className="hero-actions">
            <button type="button" className="btn" onClick={onCreateAsset}>
              Add device
            </button>
            <button type="button" className="btn ghost" onClick={onCreatePerson}>
              Add person
            </button>
          </div>
        </div>
      </header>

      <section className="stats" aria-label="Register totals">
        <button type="button" className="stat" onClick={() => onOpenAssets({ q: "", category: "all", coverage: "all", antivirus: "all" })}>
          <b>{stats.devices}</b>
          <span>Devices</span>
        </button>
        <button type="button" className="stat" onClick={onOpenPeople}>
          <b>{stats.people}</b>
          <span>Staff</span>
        </button>
        <button type="button" className="stat" onClick={() => onOpenAssets({ q: "", category: "laptop", coverage: "amc", antivirus: "all" })}>
          <b>{stats.amc}</b>
          <span>Laptops on AMC</span>
        </button>
        <button type="button" className={stats.quickHealMissing ? "stat alert" : "stat"} onClick={() => onOpenAssets({ q: "", category: "laptop", coverage: "all", antivirus: "missing" })}>
          <b>{stats.quickHealMissing}</b>
          <span>Quick Heal missing</span>
        </button>
      </section>

      <div className="split">
        <section className="panel">
          <div className="panel-head">
            <h2>Needs a look</h2>
            <span className="muted">{attention.length ? plural(attention.length, "laptop") : "Clear"}</span>
          </div>
          {attention.length === 0 ? (
            <div className="quiet-block">
              <p>{stats.laptops === 0 ? "No laptops on the register yet." : "Every laptop in this view has cover and Quick Heal."}</p>
            </div>
          ) : (
            attention.map(({ asset, reasons }) => {
              const company = companiesById.get(asset.companyId);
              return (
              <button key={asset.id} type="button" className="attention-row" onClick={() => onEditAsset(asset)}>
                {company ? <Mark company={company} size={32} /> : <span className="dash">—</span>}
                <span>
                  <span className="device-name">{holderName(peopleById, asset.personId)}</span>
                  <span className="tag">{asset.assetTag}</span>
                </span>
                <span className="stamps">
                  {reasons.map((reason) => (
                    <Stamp key={reason.label} tone={reason.tone}>
                      {reason.label}
                    </Stamp>
                  ))}
                </span>
              </button>
              );
            })
          )}
        </section>

        <section className="panel">
          {active ? (
            <>
              <div className="panel-head">
                <h2>What they hold</h2>
              </div>
              {CATEGORY_ORDER.map((category) => {
                const count = scopedAssets.filter((asset) => asset.category === category).length;
                return (
                  <button key={category} type="button" className="mix-row" onClick={() => onOpenAssets({ q: "", category, coverage: "all", antivirus: "all" })}>
                    <span>{CATEGORY_LABEL[category]}</span>
                    <strong>{count}</strong>
                  </button>
                );
              })}
            </>
          ) : (
            <>
              <div className="panel-head">
                <h2>Companies</h2>
              </div>
              {companies.length === 0 ? (
                <div className="quiet-block">
                  <p>No companies yet.</p>
                </div>
              ) : null}
              {sortCompanies(companies).map((company) => {
                const count = assets.filter((asset) => asset.companyId === company.id).length;
                const gaps = attentionAssets(assets.filter((asset) => asset.companyId === company.id)).length;
                return (
                  <button key={company.id} type="button" className="attention-row" onClick={() => onSelectCompany(company.id)}>
                    <Mark company={company} size={36} />
                    <span>
                      <span className="device-name">{company.shortName}</span>
                      <span className="muted">{company.isParent ? "Parent" : company.name}</span>
                    </span>
                    <span className="muted">
                      {plural(count, "device")}
                      {gaps ? ` · ${gaps} to review` : ""}
                    </span>
                  </button>
                );
              })}
            </>
          )}
        </section>
      </div>

      <section className="panel stack">
        <div className="panel-head">
          <h2>Recent records</h2>
          <button type="button" className="text-btn" onClick={() => onOpenAssets({ q: "", category: "all", coverage: "all", antivirus: "all" })}>
            All devices
          </button>
        </div>
        {recent.length === 0 ? (
          <div className="quiet-block">
            <p>No devices yet. Add a laptop, mouse, phone, or charger.</p>
          </div>
        ) : (
          <>
          <div className="table-wrap desk-table">
            <table>
              <thead>
                <tr>
                  <th>Tag</th>
                  <th>Device</th>
                  <th>Person</th>
                  <th>Cover</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((group) => {
                  const lead = group.find((item) => item.category === "laptop") ?? group[0];
                  const cover = coverageView(lead);
                  return (
                    <tr key={lead.assetTag}>
                      <td className="tag">{lead.assetTag}</td>
                      <td>
                        <div className="kit-lines">
                          {group.map((asset) => {
                            const spec = specLine(asset);
                            return (
                              <button key={asset.id} type="button" className="kit-line linkish" onClick={() => onEditAsset(asset)}>
                                <span className="device-name">{asset.name}</span>
                                <span className="muted">
                                  {CATEGORY_LABEL[asset.category as Category]}
                                  {spec ? ` · ${spec}` : ""}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td>{holderName(peopleById, lead.personId)}</td>
                      <td>
                        <Stamp tone={cover.tone}>{cover.short}</Stamp>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="phone-list">
            {recent.map((group) => {
              const lead = group.find((item) => item.category === "laptop") ?? group[0];
              const cover = coverageView(lead);
              return (
                <article key={lead.assetTag} className="recent-card">
                  <span className="tag">{lead.assetTag}</span>
                  <span className="muted">{holderName(peopleById, lead.personId)}</span>
                  {group.map((asset) => {
                    const spec = specLine(asset);
                    return (
                      <button key={asset.id} type="button" className="text-btn" onClick={() => onEditAsset(asset)}>
                        {asset.name}
                        <span className="muted">
                          {" "}
                          · {CATEGORY_LABEL[asset.category as Category]}
                          {spec ? ` · ${spec}` : ""}
                        </span>
                      </button>
                    );
                  })}
                  <span className="stamps left">
                    <Stamp tone={cover.tone}>{cover.short}</Stamp>
                  </span>
                </article>
              );
            })}
          </div>
          </>
        )}
      </section>
    </div>
  );
}
