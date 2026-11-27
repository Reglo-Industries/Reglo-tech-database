import { useRef, useState, type FormEvent } from "react";
import { saveMessage } from "../api";
import { useRegister } from "../store";
import type { Person, PersonDraft } from "../types";
import { Drawer } from "./Drawer";

type PersonFormProps = {
  person: Person | null;
  defaultCompanyId: string | null;
  onClose: () => void;
  onDone: (message: string) => void;
  onDelete?: () => void;
};

export function PersonForm({ person, defaultCompanyId, onClose, onDone, onDelete }: PersonFormProps) {
  const { companies, addPerson, updatePerson } = useRegister();
  const bodyRef = useRef<HTMLDivElement>(null);
  const [companyId, setCompanyId] = useState(person?.companyId ?? defaultCompanyId ?? companies[0]?.id ?? "");
  const [name, setName] = useState(person?.name ?? "");
  const [designation, setDesignation] = useState(person?.designation ?? "");
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!companyId) {
      setError("Choose a company.");
      bodyRef.current?.scrollTo({ top: 0 });
      return;
    }
    if (!name.trim()) {
      setError("Enter the person's name.");
      bodyRef.current?.scrollTo({ top: 0 });
      return;
    }
    const draft: PersonDraft = { companyId, name, designation };
    try {
      if (person) await updatePerson(person.id, draft);
      else await addPerson(draft);
      onDone(person ? "Person updated" : "Person added");
    } catch (reason) {
      setError(saveMessage(reason));
      bodyRef.current?.scrollTo({ top: 0 });
    }
  }

  return (
    <Drawer kicker={person ? "Staff" : "New person"} title={person ? "Edit person" : "Add person"} onClose={onClose}>
      <form className="drawer-form" onSubmit={onSubmit} autoComplete="off">
        <div className="drawer-body" ref={bodyRef}>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {companies.length === 0 ? (
            <p className="help">Add a company before adding a person.</p>
          ) : (
            <>
              <label className="field">
                <span>Company</span>
                <select value={companyId} onChange={(event) => setCompanyId(event.target.value)}>
                  {companies.map((company) => (
                    <option key={company.id} value={company.id}>
                      {company.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Name</span>
                <input value={name} onChange={(event) => setName(event.target.value)} />
              </label>
              <label className="field">
                <span>Designation</span>
                <input value={designation} onChange={(event) => setDesignation(event.target.value)} placeholder="IT administrator" />
              </label>
              {person && <p className="help">If you change the company, the devices they hold move with them.</p>}
            </>
          )}
        </div>
        <div className="drawer-foot">
          {onDelete ? (
            <button type="button" className="btn danger" onClick={onDelete}>
              Delete person
            </button>
          ) : (
            <span />
          )}
          <div className="foot-right">
            <button type="button" className="btn ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn" disabled={companies.length === 0}>
              Save person
            </button>
          </div>
        </div>
      </form>
    </Drawer>
  );
}
