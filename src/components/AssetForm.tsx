import { useRef, useState, type FormEvent } from "react";
import { saveMessage } from "../api";
import { CATEGORY_LABEL, CATEGORY_ORDER } from "../logic";
import { useRegister } from "../store";
import type { Asset, AssetDraft, AssetPreset, Antivirus, Category, Coverage } from "../types";
import { Drawer } from "./Drawer";

type DeviceDraft = {
  id: string | null;
  assetTag: string;
  name: string;
  serial: string;
  email: string;
  password: string;
  personId: string;
  notes: string;
  cpu: string;
  ram: string;
  storage: string;
  display: string;
  coverage: Coverage | "";
  coverageUntil: string;
  coverRef: string;
  antivirus: Antivirus | "";
  addingPerson: boolean;
  newName: string;
  newTitle: string;
};

type AssetFormProps = {
  asset: Asset | null;
  preset?: AssetPreset;
  defaultCompanyId: string | null;
  onClose: () => void;
  onDone: (message: string) => void;
  onDelete?: () => void;
};

function blankDraft(personId = ""): DeviceDraft {
  return {
    id: null,
    assetTag: "",
    name: "",
    serial: "",
    email: "",
    password: "",
    personId,
    notes: "",
    cpu: "",
    ram: "",
    storage: "",
    display: "",
    coverage: "",
    coverageUntil: "",
    coverRef: "",
    antivirus: "",
    addingPerson: false,
    newName: "",
    newTitle: "",
  };
}

function fromAsset(item: Asset): DeviceDraft {
  return {
    ...blankDraft(),
    id: item.id,
    assetTag: item.assetTag,
    name: item.name,
    serial: item.serial,
    email: item.email,
    password: item.password,
    personId: item.personId ?? "",
    notes: item.notes,
    cpu: item.cpu,
    ram: item.ram,
    storage: item.storage,
    display: item.display,
    coverage: item.coverage,
    coverageUntil: item.coverageUntil,
    coverRef: item.coverRef,
    antivirus: item.category === "laptop" ? item.antivirus : "",
  };
}

function hasEntry(draft: DeviceDraft) {
  return Boolean(
    draft.id ||
      draft.assetTag.trim() ||
      draft.name.trim() ||
      draft.serial.trim() ||
      draft.email.trim() ||
      draft.password.trim() ||
      draft.notes.trim(),
  );
}

export function AssetForm({ asset, preset, defaultCompanyId, onClose, onDone, onDelete }: AssetFormProps) {
  const { companies, people, assets, addAsset, addPerson, updateAsset } = useRegister();
  const bodyRef = useRef<HTMLDivElement>(null);
  const [companyId, setCompanyId] = useState(asset?.companyId ?? preset?.companyId ?? defaultCompanyId ?? companies[0]?.id ?? "");
  const [category, setCategory] = useState<Category>(asset?.category ?? preset?.category ?? "laptop");
  const [drafts, setDrafts] = useState<Record<Category, DeviceDraft>>(() => {
    const next = Object.fromEntries(CATEGORY_ORDER.map((item) => [item, blankDraft()])) as Record<Category, DeviceDraft>;
    if (asset) {
      const related = assets.filter((item) => item.assetTag.toUpperCase() === asset.assetTag.toUpperCase());
      for (const item of related.some((row) => row.id === asset.id) ? related : [asset]) next[item.category] = fromAsset(item);
    } else if (preset?.personId) {
      const start = preset.category ?? "laptop";
      next[start] = blankDraft(preset.personId);
    }
    return next;
  });
  const [error, setError] = useState("");
  const draft = drafts[category];

  const roster = people
    .filter((person) => person.companyId === companyId)
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name));

  function patch(partial: Partial<DeviceDraft>) {
    setDrafts((current) => ({ ...current, [category]: { ...current[category], ...partial } }));
  }

  function changeCompany(nextId: string) {
    setCompanyId(nextId);
    setDrafts((current) => {
      const next = { ...current };
      for (const item of CATEGORY_ORDER) {
        const person = people.find((row) => row.id === current[item].personId);
        if (person && person.companyId !== nextId) next[item] = { ...current[item], personId: "" };
      }
      return next;
    });
  }

  function fail(message: string) {
    setError(message);
    bodyRef.current?.scrollTo({ top: 0 });
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!companyId) {
      fail("Choose a company.");
      return;
    }
    const chosen = CATEGORY_ORDER.filter((item) => hasEntry(drafts[item]));
    if (chosen.length === 0) {
      fail("Enter the asset tag.");
      return;
    }
    for (const item of chosen) {
      const row = drafts[item];
      const label = CATEGORY_LABEL[item].toLowerCase();
      if (!row.assetTag.trim()) {
        fail(`Enter the asset tag for the ${label}.`);
        setCategory(item);
        return;
      }
      if (!row.name.trim()) {
        fail(`Enter the device name for the ${label}.`);
        setCategory(item);
        return;
      }
      const tag = row.assetTag.trim().toUpperCase();
      if (assets.some((existing) => existing.assetTag.toUpperCase() === tag && existing.category === item && existing.id !== row.id)) {
        fail(`${tag} already has a ${label}.`);
        setCategory(item);
        return;
      }
      if (item === "laptop" && !row.coverage) {
        fail("Say whether this laptop is on AMC, brand warranty, or has no cover.");
        setCategory(item);
        return;
      }
      if (item === "laptop" && row.coverage !== "none" && !row.coverageUntil) {
        fail("Enter the date the cover ends.");
        setCategory(item);
        return;
      }
      if (item === "laptop" && row.antivirus !== "installed" && row.antivirus !== "missing") {
        fail("Say whether Quick Heal is installed.");
        setCategory(item);
        return;
      }
      if (row.addingPerson && !row.newName.trim()) {
        fail(`Enter the person's name for the ${label}.`);
        setCategory(item);
        return;
      }
    }

    try {
      const createdPeople = new Map<string, string>();
      for (const item of chosen) {
        const row = drafts[item];
        let personId = row.addingPerson ? null : row.personId || null;
        if (row.addingPerson) {
          const key = `${row.newName.trim().toLowerCase()}|${row.newTitle.trim().toLowerCase()}`;
          const known = createdPeople.get(key);
          personId = known ?? (await addPerson({ companyId, name: row.newName.trim(), designation: row.newTitle.trim() })).id;
          createdPeople.set(key, personId);
        }
        const next: AssetDraft = {
          companyId,
          personId,
          assetTag: row.assetTag.trim().toUpperCase(),
          category: item,
          name: row.name,
          serial: row.serial,
          cpu: row.cpu,
          ram: row.ram,
          storage: row.storage,
          display: row.display,
          coverage: row.coverage || "none",
          coverageUntil: row.coverageUntil,
          coverRef: row.coverRef,
          antivirus: item === "laptop" ? (row.antivirus === "installed" ? "installed" : "missing") : "not_applicable",
          email: row.email,
          password: row.password,
          notes: row.notes,
        };
        if (row.id) await updateAsset(row.id, next);
        else await addAsset(next);
      }
      onDone(chosen.length === 1 ? (asset ? "Device updated" : "Device added") : `${chosen.length} devices saved`);
    } catch (reason) {
      fail(saveMessage(reason));
    }
  }

  const serialLabel = category === "phone" ? "IMEI or serial" : "Serial number";

  return (
    <Drawer kicker={asset ? asset.assetTag : "New device"} title={asset ? "Edit device" : "Add device"} onClose={onClose}>
      <form className="drawer-form" onSubmit={onSubmit} autoComplete="off">
        <div className="drawer-body" ref={bodyRef}>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {companies.length === 0 ? (
            <p className="help">Add a company before recording a device.</p>
          ) : (
            <>
              <label className="field">
                <span>Company</span>
                <select value={companyId} onChange={(event) => changeCompany(event.target.value)}>
                  {companies.map((company) => (
                    <option key={company.id} value={company.id}>
                      {company.name}
                    </option>
                  ))}
                </select>
              </label>
              <div>
                <span className="field">
                  <span>Device</span>
                </span>
                <div className="segment" role="group" aria-label="Device type">
                  {CATEGORY_ORDER.map((item) => (
                    <button key={item} type="button" className={category === item ? "on" : undefined} aria-pressed={category === item} onClick={() => setCategory(item)}>
                      {CATEGORY_LABEL[item]}
                    </button>
                  ))}
                </div>
                <p className="help">Each type keeps its own tag, name, mail, password, and holder.</p>
              </div>
              <div className="form-grid">
                <label className="field">
                  <span>Asset tag</span>
                  <input value={draft.assetTag} onChange={(event) => patch({ assetTag: event.target.value })} placeholder="RGL-LT-1042" maxLength={24} />
                </label>
                <label className="field">
                  <span>Device name</span>
                  <input value={draft.name} onChange={(event) => patch({ name: event.target.value })} placeholder="ThinkPad E14 Gen 5" />
                </label>
                <label className="field wide">
                  <span>{serialLabel}</span>
                  <input value={draft.serial} onChange={(event) => patch({ serial: event.target.value })} />
                </label>
                <label className="field">
                  <span>Mail ID</span>
                  <input type="text" value={draft.email} onChange={(event) => patch({ email: event.target.value })} autoComplete="off" placeholder="name@company.com" />
                </label>
                <label className="field">
                  <span>Password</span>
                  <input type="text" value={draft.password} onChange={(event) => patch({ password: event.target.value })} autoComplete="off" />
                </label>
              </div>
              <label className="field">
                <span>Held by</span>
                <select value={draft.personId} disabled={draft.addingPerson} onChange={(event) => patch({ personId: event.target.value })}>
                  <option value="">In stock — not with a person</option>
                  {roster.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                      {person.designation ? ` · ${person.designation}` : ""}
                    </option>
                  ))}
                </select>
              </label>
              {draft.addingPerson && (
                <div className="form-grid">
                  <label className="field">
                    <span>New person</span>
                    <input value={draft.newName} onChange={(event) => patch({ newName: event.target.value })} />
                  </label>
                  <label className="field">
                    <span>Designation</span>
                    <input value={draft.newTitle} onChange={(event) => patch({ newTitle: event.target.value })} />
                  </label>
                </div>
              )}
              <button type="button" className="text-btn" onClick={() => patch({ addingPerson: !draft.addingPerson })}>
                {draft.addingPerson ? "Choose someone already listed" : "Add a person in this company"}
              </button>

              {category === "laptop" && (
                <>
                  <div className="form-grid">
                    <label className="field">
                      <span>Processor</span>
                      <input value={draft.cpu} onChange={(event) => patch({ cpu: event.target.value })} placeholder="Intel Core i5-1335U" />
                    </label>
                    <label className="field">
                      <span>Memory</span>
                      <input value={draft.ram} onChange={(event) => patch({ ram: event.target.value })} placeholder="16 GB" />
                    </label>
                    <label className="field">
                      <span>Storage</span>
                      <input value={draft.storage} onChange={(event) => patch({ storage: event.target.value })} placeholder="512 GB SSD" />
                    </label>
                    <label className="field">
                      <span>Display</span>
                      <input value={draft.display} onChange={(event) => patch({ display: event.target.value })} placeholder="14 inch" />
                    </label>
                  </div>
                  <div>
                    <span className="field">
                      <span>Cover</span>
                    </span>
                    <div className="segment" role="group" aria-label="Laptop cover">
                      {(
                        [
                          ["amc", "AMC"],
                          ["warranty", "Brand warranty"],
                          ["none", "No cover"],
                        ] as const
                      ).map(([value, label]) => (
                        <button key={value} type="button" className={draft.coverage === value ? "on" : undefined} aria-pressed={draft.coverage === value} onClick={() => patch({ coverage: value })}>
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {draft.coverage !== "none" && draft.coverage !== "" && (
                    <div className="form-grid">
                      <label className="field">
                        <span>Cover ends</span>
                        <input type="date" value={draft.coverageUntil} onChange={(event) => patch({ coverageUntil: event.target.value })} />
                      </label>
                      <label className="field">
                        <span>Reference</span>
                        <input value={draft.coverRef} onChange={(event) => patch({ coverRef: event.target.value })} placeholder="AMC contract or warranty name" />
                      </label>
                    </div>
                  )}
                  <div>
                    <span className="field">
                      <span>Quick Heal</span>
                    </span>
                    <div className="segment" role="group" aria-label="Quick Heal">
                      <button type="button" className={draft.antivirus === "installed" ? "on" : undefined} aria-pressed={draft.antivirus === "installed"} onClick={() => patch({ antivirus: "installed" })}>
                        Installed
                      </button>
                      <button type="button" className={draft.antivirus === "missing" ? "on" : undefined} aria-pressed={draft.antivirus === "missing"} onClick={() => patch({ antivirus: "missing" })}>
                        Not installed
                      </button>
                    </div>
                    <p className="help">Quick Heal is recorded only for laptops.</p>
                  </div>
                </>
              )}
              <label className="field">
                <span>Notes</span>
                <textarea value={draft.notes} onChange={(event) => patch({ notes: event.target.value })} rows={3} />
              </label>
            </>
          )}
        </div>
        <div className="drawer-foot">
          {onDelete ? (
            <button type="button" className="btn danger" onClick={onDelete}>
              Delete device
            </button>
          ) : (
            <span />
          )}
          <div className="foot-right">
            <button type="button" className="btn ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn" disabled={companies.length === 0}>
              Save device
            </button>
          </div>
        </div>
      </form>
    </Drawer>
  );
}
