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
  const [email, setEmail] = useState(asset?.email ?? "");
  const [password, setPassword] = useState(asset?.password ?? "");
  const [notes, setNotes] = useState(asset?.notes ?? "");
  const [error, setError] = useState("");
  const [pieces, setPieces] = useState(() =>
    asset
      ? assets
          .filter((item) => item.assetTag.toUpperCase() === asset.assetTag.toUpperCase() && item.id !== asset.id)
          .slice()
          .sort((a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category))
          .map((item) => ({ id: item.id, category: item.category, name: item.name, serial: item.serial }))
      : [],
  );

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
    if (assets.some((item) => item.assetTag.toUpperCase() === tag && item.category === category && item.id !== asset?.id)) {
      fail(`${tag} already has a ${CATEGORY_LABEL[category].toLowerCase()}.`);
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
    if (pieces.some((piece) => !piece.name.trim())) {
      fail("Enter a name for every device in this set.");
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
      email,
      password,
      notes,
    };

    try {
      if (asset) {
        await updateAsset(asset.id, draft);
        for (const piece of pieces) {
          const original = assets.find((item) => item.id === piece.id);
          if (!original) continue;
          await updateAsset(piece.id, {
            ...original,
            companyId,
            personId: draft.personId,
            assetTag: tag,
            name: piece.name,
            serial: piece.serial,
            email,
            password,
          });
        }
      } else await addAsset(draft, addingPerson ? { name: newName, designation: newTitle } : undefined);
      onDone(asset ? "Device updated" : "Device added");
    } catch (reason) {
      fail(saveMessage(reason));
    }
  }

  const serialLabel = category === "phone" ? "IMEI or serial" : "Serial number";
  const tagKey = assetTag.trim().toUpperCase();
  const tagMates = assets.filter((item) => item.assetTag.toUpperCase() === tagKey && item.id !== asset?.id);
  const mate = tagMates[0];
  const matePerson = mate?.personId ? people.find((person) => person.id === mate.personId) : undefined;

  function adoptTag() {
    const next = assetTag.trim().toUpperCase();
    const found = assets.find((item) => item.assetTag.toUpperCase() === next && item.id !== asset?.id);
    if (!found) return;
    setCompanyId(found.companyId);
    setPersonId(found.personId ?? "");
  }

  return (
    <Drawer kicker={asset ? asset.assetTag : "New device"} title={asset ? (pieces.length ? "Edit set" : "Edit device") : "Add device"} onClose={onClose}>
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
              {pieces.length === 0 && (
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
              )}
              <div className="form-grid">
                <label className="field">
                  <span>Asset tag</span>
                  <input value={assetTag} onChange={(event) => setAssetTag(event.target.value)} onBlur={adoptTag} placeholder="RGL-LT-1042" maxLength={24} />
                  {!asset && mate && (
                    <p className="help">
                      {tagKey} is already {matePerson ? `${matePerson.name}'s` : "an in-stock"} set. This {CATEGORY_LABEL[category].toLowerCase()} joins that set.
                    </p>
                  )}
                </label>
                <label className="field">
                  <span>{pieces.length ? `${CATEGORY_LABEL[category]} name` : "Device name"}</span>
                  <input value={name} onChange={(event) => setName(event.target.value)} placeholder="ThinkPad E14 Gen 5" />
                </label>
                <label className="field wide">
                  <span>{serialLabel}</span>
                  <input value={serial} onChange={(event) => setSerial(event.target.value)} />
                </label>
                <label className="field">
                  <span>Mail ID</span>
                  <input type="text" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="off" placeholder="name@company.com" />
                </label>
                <label className="field">
                  <span>Password</span>
                  <input type="text" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="off" />
                </label>
              </div>
              {pieces.map((piece) => (
                <div className="form-grid" key={piece.id}>
                  <label className="field">
                    <span>{CATEGORY_LABEL[piece.category]} name</span>
                    <input
                      value={piece.name}
                      onChange={(event) => setPieces((current) => current.map((item) => (item.id === piece.id ? { ...item, name: event.target.value } : item)))}
                    />
                  </label>
                  <label className="field">
                    <span>{piece.category === "phone" ? "IMEI or serial" : "Serial number"}</span>
                    <input
                      value={piece.serial}
                      onChange={(event) => setPieces((current) => current.map((item) => (item.id === piece.id ? { ...item, serial: event.target.value } : item)))}
                    />
                  </label>
                </div>
              ))}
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
