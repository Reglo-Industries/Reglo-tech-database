import { plural, sortCompanies } from "../logic";
import { useRegister } from "../store";
import type { Company } from "../types";
import { Mark } from "../components/Mark";

type CompaniesProps = {
  companyId: string;
  onCreate: () => void;
  onEdit: (company: Company) => void;
  onDelete: (company: Company) => void;
  onOpen: (id: string) => void;
};

export function Companies({ companyId, onCreate, onEdit, onDelete, onOpen }: CompaniesProps) {
  const { companies, people, assets } = useRegister();
  const ordered = sortCompanies(companies);

  return (
    <div>
      <header className="page-head">
        <div>
          <p className="kicker">Group</p>
          <h1>Companies</h1>
          <p className="page-sub">Reglo and the companies beside it. Add another company and give it a logo.</p>
        </div>
        <button type="button" className="btn" onClick={onCreate}>
          Add company
        </button>
      </header>

      {ordered.length === 0 ? (
        <div className="empty">
          <h2>No companies yet</h2>
          <p>Add the parent company, then the others. A logo is optional.</p>
          <button type="button" className="btn" onClick={onCreate}>
            Add company
          </button>
        </div>
      ) : (
        <div className="company-grid">
          {ordered.map((company) => {
            const deviceCount = assets.filter((asset) => asset.companyId === company.id).length;
            const peopleCount = people.filter((person) => person.companyId === company.id).length;
            return (
              <article key={company.id} className={company.id === companyId ? "company-card current" : "company-card"}>
                <Mark company={company} size={72} />
                <div>
                  <p className="kicker">{company.isParent ? "Parent company" : "Company"}</p>
                  <h3>{company.name}</h3>
                  <p className="muted" style={{ marginTop: 8 }}>
                    {plural(deviceCount, "device")} · {plural(peopleCount, "person", "people")}
                  </p>
                </div>
                <div className="card-actions">
                  <button type="button" className="btn" onClick={() => onOpen(company.id)}>
                    Open register
                  </button>
                  <button type="button" className="text-btn" onClick={() => onEdit(company)}>
                    Edit
                  </button>
                  <button type="button" className="text-btn danger" onClick={() => onDelete(company)}>
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
