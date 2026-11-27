import { useRef, useState, type FormEvent } from "react";
import { saveMessage } from "../api";
import { COLORS, monogramFrom, nextColor } from "../logic";
import { fileToLogo } from "../logo";
import { useRegister } from "../store";
import type { Company, CompanyDraft } from "../types";
import { Drawer } from "./Drawer";
import { Mark } from "./Mark";

type CompanyFormProps = {
  company: Company | null;
  onClose: () => void;
  onDone: (message: string) => void;
  onDelete?: () => void;
};

export function CompanyForm({ company, onClose, onDone, onDelete }: CompanyFormProps) {
  const { companies, addCompany, updateCompany } = useRegister();
  const bodyRef = useRef<HTMLDivElement>(null);
  const [name, setName] = useState(company?.name ?? "");
  const [shortName, setShortName] = useState(company?.shortName ?? "");
  const [monogram, setMonogram] = useState(company?.monogram ?? "");
  const [color, setColor] = useState(company?.color ?? nextColor(companies));
  const [isParent, setIsParent] = useState(company?.isParent ?? false);
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(company?.logoDataUrl ?? null);
  const [error, setError] = useState("");

  const preview: Company = {
    id: company?.id ?? "preview",
    name: name || "Company",
    shortName: shortName || "New",
    monogram: (monogram || monogramFrom(shortName, name) || "CO").slice(0, 3),
    isParent,
    color,
    logoDataUrl,
    updatedAt: company?.updatedAt ?? "",
  };

  async function onFile(file: File | undefined) {
    if (!file) return;
    try {
      setLogoDataUrl(await fileToLogo(file));
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not use that logo.");
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const legal = name.trim();
    if (!legal) {
      setError("Enter the company name.");
      bodyRef.current?.scrollTo({ top: 0 });
      return;
    }
    const short = (shortName.trim() || legal.split(/\s+/)[0] || legal).trim();
    const letters = (monogram.trim() || monogramFrom(short, legal)).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 3);
    const draft: CompanyDraft = {
      name: legal,
      shortName: short,
      monogram: letters || "CO",
      isParent,
      color,
      logoDataUrl,
    };
    try {
      if (company) await updateCompany(company.id, draft);
      else await addCompany(draft);
      onDone(company ? "Company updated" : "Company added");
    } catch (reason) {
      setError(saveMessage(reason));
      bodyRef.current?.scrollTo({ top: 0 });
    }
  }

  const otherParent = companies.find((item) => item.isParent && item.id !== company?.id);

  return (
    <Drawer kicker={company ? "Company" : "New company"} title={company ? "Edit company" : "Add company"} onClose={onClose}>
      <form className="drawer-form" onSubmit={onSubmit} autoComplete="off">
        <div className="drawer-body" ref={bodyRef}>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="logo-row">
            <Mark company={preview} size={72} />
            <div className="logo-actions">
              <label className="btn ghost">
                Upload logo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  hidden
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    void onFile(file);
                  }}
                />
              </label>
              {logoDataUrl && (
                <button type="button" className="text-btn" onClick={() => setLogoDataUrl(null)}>
                  Remove logo
                </button>
              )}
            </div>
          </div>
          <p className="help">A square logo sits cleanly in the mark. Without one, the desk uses the letters and colour.</p>
          <label className="field">
            <span>Legal name</span>
            <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Reglo Industries Pvt Ltd" />
          </label>
          <div className="form-grid">
            <label className="field">
              <span>Short name</span>
              <input value={shortName} onChange={(event) => setShortName(event.target.value)} placeholder="Reglo" />
            </label>
            <label className="field">
              <span>Mark letters</span>
              <input value={monogram} onChange={(event) => setMonogram(event.target.value)} maxLength={3} placeholder="RI" />
            </label>
          </div>
          <div className="field">
            <span>Mark colour</span>
            <div className="swatches">
              {COLORS.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  className={color === swatch ? "swatch on" : "swatch"}
                  style={{ background: swatch }}
                  aria-label={`Colour ${swatch}`}
                  aria-pressed={color === swatch}
                  onClick={() => setColor(swatch)}
                />
              ))}
            </div>
          </div>
          <label className="check">
            <input type="checkbox" checked={isParent} onChange={(event) => setIsParent(event.target.checked)} />
            <span>
              Parent company
              {otherParent && isParent ? ` — replaces ${otherParent.shortName}` : ""}
            </span>
          </label>
        </div>
        <div className="drawer-foot">
          {onDelete ? (
            <button type="button" className="btn danger" onClick={onDelete}>
              Delete company
            </button>
          ) : (
            <span />
          )}
          <div className="foot-right">
            <button type="button" className="btn ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn">
              Save company
            </button>
          </div>
        </div>
      </form>
    </Drawer>
  );
}
