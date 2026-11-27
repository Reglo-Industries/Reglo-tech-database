import { useRef, useState, type FormEvent } from "react";
import { saveMessage } from "../api";
import { CATEGORY_LABEL, CATEGORY_ORDER } from "../logic";
import { useRegister } from "../store";
import type { Asset, AssetDraft, AssetPreset, Antivirus, Category, Coverage } from "../types";
import { Drawer } from "./Drawer";

type AssetFormProps = {
  asset: Asset | null;
  preset?: AssetPreset;
  defaultCompanyId: string | null;
  onClose: () => void;
  onDone: (message: string) => void;
  onDelete?: () => void;
};

export function AssetForm({ asset, preset, defaultCompanyId, onClose, onDone, onDelete }: AssetFormProps) {
  const { companies, people, assets, addAsset, updateAsset } = useRegister();
  const bodyRef = useRef<HTMLDivElement>(null);
  const [companyId, setCompanyId] = useState(asset?.companyId ?? preset?.companyId ?? defaultCompanyId ?? companies[0]?.id ?? "");
  const [category, setCategory] = useState<Category>(asset?.category ?? preset?.category ?? "laptop");
  const [assetTag, setAssetTag] = useState(asset?.assetTag ?? "");
  const [name, setName] = useState(asset?.name ?? "");
  const [serial, setSerial] = useState(asset?.serial ?? "");
  const [personId, setPersonId] = useState(asset?.personId ?? preset?.personId ?? "");
  const [addingPerson, setAddingPerson] = useState(false);
  const [newName, setNewName] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [cpu, setCpu] = useState(asset?.cpu ?? "");
  const [ram, setRam] = useState(asset?.ram ?? "");
  const [storage, setStorage] = useState(asset?.storage ?? "");
  const [display, setDisplay] = useState(asset?.display ?? "");
  const [coverage, setCoverage] = useState<Coverage | "">(asset ? asset.coverage : "");
  const [coverageUntil, setCoverageUntil] = useState(asset?.coverageUntil ?? "");
  const [coverRef, setCoverRef] = useState(asset?.coverRef ?? "");
  const [antivirus, setAntivirus] = useState<Antivirus | "">(asset?.category === "laptop" ? asset.antivirus : "");
  const [notes, setNotes] = useState(asset?.notes ?? "");
  const [error, setError] = useState("");

  const roster = people
    .filter((person) => person.companyId === companyId)
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name));

  function changeCompany(nextId: string) {
    setCompanyId(nextId);
    setPersonId((current) => {
      const person = people.find((item) => item.id === current);
      if (person && person.companyId !== nextId) return "";
      return current;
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
    const tag = assetTag.trim().toUpperCase();
    if (!tag) {
      fail("Enter the asset tag.");
      return;
    }
    if (!name.trim()) {
      fail("Enter the device name.");
      return;
    }
    if (assets.some((item) => item.assetTag.toUpperCase() === tag && item.id !== asset?.id)) {
      fail(`${tag} is already on the register.`);
      return;
    }
    if (category === "laptop" && !coverage) {
      fail("Say whether this laptop is on AMC, brand warranty, or has no cover.");
      return;
    }
    if (category === "laptop" && coverage !== "none" && !coverageUntil) {
      fail("Enter the date the cover ends.");
      return;
    }
    if (category === "laptop" && antivirus !== "installed" && antivirus !== "missing") {
      fail("Say whether Quick Heal is installed.");
      return;
    }

    if (addingPerson && !newName.trim()) {
      fail("Enter the person's name.");
      return;
    }

    const draft: AssetDraft = {
      companyId,
      personId: addingPerson ? null : personId || null,
      assetTag: tag,
      category,
      name,
      serial,
      cpu,
      ram,
      storage,
      display,
      coverage: coverage || "none",
      coverageUntil,
      coverRef,
      antivirus: category === "laptop" ? (antivirus === "installed" ? "installed" : "missing") : "not_applicable",
      notes,
    };

    try {
      if (asset) await updateAsset(asset.id, draft);
      else await addAsset(draft, addingPerson ? { name: newName, designation: newTitle } : undefined);
      onDone(asset ? "Device updated" : "Device added");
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
              </div>
              <div className="form-grid">
                <label className="field">
                  <span>Asset tag</span>
                  <input value={assetTag} onChange={(event) => setAssetTag(event.target.value)} placeholder="RGL-LT-1042" maxLength={24} />
                </label>
                <label className="field">
                  <span>Device name</span>
                  <input value={name} onChange={(event) => setName(event.target.value)} placeholder="ThinkPad E14 Gen 5" />
                </label>
                <label className="field wide">
                  <span>{serialLabel}</span>
                  <input value={serial} onChange={(event) => setSerial(event.target.value)} />
                </label>
              </div>
              <label className="field">
                <span>Held by</span>
                <select
                  value={personId}
                  disabled={addingPerson}
                  onChange={(event) => setPersonId(event.target.value)}
                >
                  <option value="">In stock — not with a person</option>
                  {roster.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                      {person.designation ? ` · ${person.designation}` : ""}
                    </option>
                  ))}
                </select>
              </label>
              {addingPerson && (
                <div className="form-grid">
                  <label className="field">
                    <span>New person</span>
                    <input value={newName} onChange={(event) => setNewName(event.target.value)} />
                  </label>
                  <label className="field">
                    <span>Designation</span>
                    <input value={newTitle} onChange={(event) => setNewTitle(event.target.value)} />
                  </label>
                </div>
              )}
              <button type="button" className="text-btn" onClick={() => setAddingPerson((value) => !value)}>
                {addingPerson ? "Choose someone already listed" : "Add a person in this company"}
              </button>

              {category === "laptop" && (
                <>
                  <div className="form-grid">
                    <label className="field">
                      <span>Processor</span>
                      <input value={cpu} onChange={(event) => setCpu(event.target.value)} placeholder="Intel Core i5-1335U" />
                    </label>
                    <label className="field">
                      <span>Memory</span>
                      <input value={ram} onChange={(event) => setRam(event.target.value)} placeholder="16 GB" />
                    </label>
                    <label className="field">
                      <span>Storage</span>
                      <input value={storage} onChange={(event) => setStorage(event.target.value)} placeholder="512 GB SSD" />
                    </label>
                    <label className="field">
                      <span>Display</span>
                      <input value={display} onChange={(event) => setDisplay(event.target.value)} placeholder="14 inch" />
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
                        <button key={value} type="button" className={coverage === value ? "on" : undefined} aria-pressed={coverage === value} onClick={() => setCoverage(value)}>
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {coverage !== "none" && coverage !== "" && (
                    <div className="form-grid">
                      <label className="field">
                        <span>Cover ends</span>
                        <input type="date" value={coverageUntil} onChange={(event) => setCoverageUntil(event.target.value)} />
                      </label>
                      <label className="field">
                        <span>Reference</span>
                        <input value={coverRef} onChange={(event) => setCoverRef(event.target.value)} placeholder="AMC contract or warranty name" />
                      </label>
                    </div>
                  )}
                  <div>
                    <span className="field">
                      <span>Quick Heal</span>
                    </span>
                    <div className="segment" role="group" aria-label="Quick Heal">
                      <button type="button" className={antivirus === "installed" ? "on" : undefined} aria-pressed={antivirus === "installed"} onClick={() => setAntivirus("installed")}>
                        Installed
                      </button>
                      <button type="button" className={antivirus === "missing" ? "on" : undefined} aria-pressed={antivirus === "missing"} onClick={() => setAntivirus("missing")}>
                        Not installed
                      </button>
                    </div>
                    <p className="help">Quick Heal is recorded only for laptops.</p>
                  </div>
                </>
              )}
              <label className="field">
                <span>Notes</span>
                <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} />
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
