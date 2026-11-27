import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, type RegisterResponse } from "./api";
import type { AssetDraft, CompanyDraft, PersonDraft, RegisterState } from "./types";

const STORAGE_KEY = "reglo-desk-register-v1";
const MOVED_KEY = "reglo-desk-moved-to-server";

const EMPTY: RegisterState = { companies: [], people: [], assets: [] };

type RegisterContextValue = RegisterState & {
  ready: boolean;
  storageError: string | null;
  reload: () => Promise<void>;
  addCompany: (input: CompanyDraft) => Promise<void>;
  updateCompany: (id: string, input: CompanyDraft) => Promise<void>;
  deleteCompany: (id: string) => Promise<void>;
  addPerson: (input: PersonDraft) => Promise<{ id: string }>;
  updatePerson: (id: string, input: PersonDraft) => Promise<void>;
  deletePerson: (id: string) => Promise<void>;
  addAsset: (input: AssetDraft, newPerson?: { name: string; designation: string }) => Promise<void>;
  updateAsset: (id: string, input: AssetDraft) => Promise<void>;
  deleteAsset: (id: string) => Promise<void>;
  replaceAll: (next: RegisterState) => Promise<void>;
  resetDemo: () => Promise<void>;
};

const RegisterContext = createContext<RegisterContextValue | null>(null);

function readLocal(): RegisterState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { version?: number; companies?: unknown; people?: unknown; assets?: unknown };
    if (parsed.version !== 1 || !Array.isArray(parsed.companies) || !Array.isArray(parsed.people) || !Array.isArray(parsed.assets)) return null;
    return { companies: parsed.companies as RegisterState["companies"], people: parsed.people as RegisterState["people"], assets: parsed.assets as RegisterState["assets"] };
  } catch {
    return null;
  }
}

function applyResponse(data: RegisterResponse): RegisterState {
  return { companies: data.companies, people: data.people, assets: data.assets };
}

export function RegisterProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<RegisterState>(EMPTY);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const loaded = await api<RegisterResponse>("/api/register");
    if (loaded.justSeeded && localStorage.getItem(MOVED_KEY) !== "1") {
      const local = readLocal();
      if (local) {
        const replaced = await api<RegisterResponse>("/api/register", {
          method: "PUT",
          body: JSON.stringify({ version: 1, ...local }),
        });
        localStorage.setItem(MOVED_KEY, "1");
        setState(applyResponse(replaced));
        setStorageError(null);
        setReady(true);
        return;
      }
      localStorage.setItem(MOVED_KEY, "1");
    }
    setState(applyResponse(loaded));
    setStorageError(null);
    setReady(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    reload().catch((reason) => {
      if (cancelled) return;
      setStorageError(reason instanceof Error ? reason.message : "The desk could not reach the register.");
    });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const refresh = useCallback(async () => {
    const loaded = await api<RegisterResponse>("/api/register");
    setState(applyResponse(loaded));
    setStorageError(null);
  }, []);

  const apiValue = useMemo<RegisterContextValue>(() => {
    return {
      ...state,
      ready,
      storageError,
      reload,
      async addCompany(input) {
        await api("/api/companies", { method: "POST", body: JSON.stringify(input) });
        await refresh();
      },
      async updateCompany(id, input) {
        await api(`/api/companies/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(input) });
        await refresh();
      },
      async deleteCompany(id) {
        await api(`/api/companies/${encodeURIComponent(id)}`, { method: "DELETE" });
        await refresh();
      },
      async addPerson(input) {
        const body = await api<{ person: { id: string } }>("/api/people", { method: "POST", body: JSON.stringify(input) });
        await refresh();
        return { id: body.person.id };
      },
      async updatePerson(id, input) {
        await api(`/api/people/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(input) });
        await refresh();
      },
      async deletePerson(id) {
        await api(`/api/people/${encodeURIComponent(id)}`, { method: "DELETE" });
        await refresh();
      },
      async addAsset(input, newPerson) {
        await api("/api/assets", { method: "POST", body: JSON.stringify(newPerson ? { ...input, newPerson } : input) });
        await refresh();
      },
      async updateAsset(id, input) {
        await api(`/api/assets/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(input) });
        await refresh();
      },
      async deleteAsset(id) {
        await api(`/api/assets/${encodeURIComponent(id)}`, { method: "DELETE" });
        await refresh();
      },
      async replaceAll(next) {
        const replaced = await api<RegisterResponse>("/api/register", { method: "PUT", body: JSON.stringify({ version: 1, ...next }) });
        setState(applyResponse(replaced));
        setStorageError(null);
      },
      async resetDemo() {
        const replaced = await api<RegisterResponse>("/api/register/sample", { method: "POST" });
        setState(applyResponse(replaced));
        setStorageError(null);
      },
    };
  }, [refresh, reload, ready, state, storageError]);

  return <RegisterContext.Provider value={apiValue}>{children}</RegisterContext.Provider>;
}

export function useRegister() {
  const value = useContext(RegisterContext);
  if (!value) throw new Error("useRegister must be used inside RegisterProvider");
  return value;
}
