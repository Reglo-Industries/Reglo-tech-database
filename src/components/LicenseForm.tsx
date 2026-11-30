import { useRef, useState, type FormEvent } from "react";
import { saveMessage } from "../api";
import { useRegister } from "../store";
import type { License, LicenseDraft } from "../types";
import { Drawer } from "./Drawer";

type LicenseFormProps = {
  license: License | null;
  onClose: () => void;
  onDone: (message: string) => void;
  onDelete?: () => void;
};

export function LicenseForm({ license, onClose, onDone, onDelete }: LicenseFormProps) {
  const { addLicense, updateLicense } = useRegister();
  const bodyRef = useRef<HTMLDivElement>(null);
  const [holder, setHolder] = useState(license?.holder ?? "");
  const [category, setCategory] = useState(license?.category ?? "");
  const [plan, setPlan] = useState(license?.plan ?? "");
  const [seats, setSeats] = useState(license?.seats ?? "");
  const [amount, setAmount] = useState(license?.amount ?? "");
  const [expiresOn, setExpiresOn] = useState(license?.expiresOn ?? "");
  const [card, setCard] = useState(license?.card ?? "");
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!holder.trim()) {
      setError("Enter the company or service.");
      bodyRef.current?.scrollTo({ top: 0 });
      return;
    }
    const draft: LicenseDraft = { holder, category, plan, seats, amount, expiresOn, card };
    try {
      if (license) await updateLicense(license.id, draft);
      else await addLicense(draft);
      onDone(license ? "License updated" : "License added");
    } catch (reason) {
      setError(saveMessage(reason));
      bodyRef.current?.scrollTo({ top: 0 });
    }
  }

  return (
    <Drawer kicker={license ? "Subscription" : "New license"} title={license ? "Edit license" : "Add license"} onClose={onClose} centered>
      <form className="drawer-form" onSubmit={onSubmit} autoComplete="off">
        <div className="drawer-body" ref={bodyRef}>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="form-grid">
            <label className="field">
              <span>Company or service</span>
              <input value={holder} onChange={(event) => setHolder(event.target.value)} placeholder="Reglo" />
            </label>
            <label className="field">
              <span>Category</span>
              <input value={category} onChange={(event) => setCategory(event.target.value)} placeholder="Zoho Books" list="license-categories" />
              <datalist id="license-categories">
                <option value="Zoho Books" />
                <option value="People" />
                <option value="Adobe" />
              </datalist>
            </label>
            <label className="field wide">
              <span>Plan</span>
              <input value={plan} onChange={(event) => setPlan(event.target.value)} placeholder="premium" />
            </label>
            <label className="field wide">
              <span>User licence</span>
              <input value={seats} onChange={(event) => setSeats(event.target.value)} placeholder="User : 12  Non user : 6" />
            </label>
            <label className="field">
              <span>Amount</span>
              <input value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="10,605" />
            </label>
            <label className="field">
              <span>Expire date</span>
              <input value={expiresOn} onChange={(event) => setExpiresOn(event.target.value)} placeholder="17-May-27" />
            </label>
            <label className="field wide">
              <span>Card</span>
              <input value={card} onChange={(event) => setCard(event.target.value)} placeholder="3126" />
            </label>
          </div>
        </div>
        <div className="drawer-foot">
          {onDelete ? (
            <button type="button" className="btn danger" onClick={onDelete}>
              Delete license
            </button>
          ) : (
            <span />
          )}
          <div className="foot-right">
            <button type="button" className="btn ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn">
              Save license
            </button>
          </div>
        </div>
      </form>
    </Drawer>
  );
}
