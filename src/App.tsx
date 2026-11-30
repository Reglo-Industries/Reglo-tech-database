import { useEffect, useState } from "react";
import { AssetForm } from "./components/AssetForm";
import { CompanyForm } from "./components/CompanyForm";
import { LicenseForm } from "./components/LicenseForm";
import { PersonForm } from "./components/PersonForm";
import { Sidebar } from "./components/Sidebar";
import { saveMessage } from "./api";
import { downloadRegister, EMPTY_FILTERS, parseRegister, type AssetFilters } from "./logic";
import { useRegister } from "./store";
import type { SessionUser } from "./session";
import type { Asset, AssetPreset, Company, License, Person, View } from "./types";
import { Assets } from "./views/Assets";
import { Companies } from "./views/Companies";
import { Licenses } from "./views/Licenses";
import { Overview } from "./views/Overview";
import { People } from "./views/People";

type Panel =
  | { kind: "asset"; asset: Asset | null; preset?: AssetPreset }
  | { kind: "person"; person: Person | null }
  | { kind: "company"; company: Company | null }
  | { kind: "license"; license: License | null };

type ConfirmState = {
  title: string;
  body: string;
  confirmLabel: string;
  run: () => void | Promise<void>;
};

const VIEW_TITLE: Record<View, string> = {
  overview: "Overview",
  assets: "Assets",
  people: "People",
  companies: "Companies",
  licenses: "Licenses",
};

export function App({ user, onSignOut }: { user: SessionUser; onSignOut: () => void }) {
  const register = useRegister();
  const [view, setView] = useState<View>("overview");
  const [companyId, setCompanyId] = useState("all");
  const [filters, setFilters] = useState<AssetFilters>(EMPTY_FILTERS);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    document.title = `${VIEW_TITLE[view]} · Reglo Desk`;
  }, [view]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (confirm) {
        setConfirm(null);
        return;
      }
      if (panel) setPanel(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirm, panel]);

  const defaultCompanyId = companyId === "all" ? null : companyId;

  if (!register.ready) {
    return (
      <div className="app boot">
        <main className="main">
          <header className="hero">
            <div>
              <p className="kicker">Reglo desk</p>
              <h1>{register.storageError ? "The register is offline" : "Opening the register"}</h1>
              <p className="page-sub">{register.storageError ?? "Loading companies, staff, and devices."}</p>
              {register.storageError && (
                <div className="hero-actions">
                  <button type="button" className="btn" onClick={() => void register.reload().catch(() => undefined)}>
                    Try again
                  </button>
                </div>
              )}
            </div>
          </header>
        </main>
      </div>
    );
  }

  function askDeleteAsset(asset: Asset) {
    setConfirm({
      title: `Delete ${asset.assetTag}?`,
      body: `${asset.name} will leave the register. This can be undone only if you still have an export.`,
      confirmLabel: "Delete device",
      run: async () => {
        await register.deleteAsset(asset.id);
        setPanel(null);
        setToast(`${asset.assetTag} deleted`);
      },
    });
  }

  function askDeleteSet(group: Asset[]) {
    const tag = group[0]?.assetTag ?? "this set";
    const names = group.map((asset) => asset.name).join(", ");
    setConfirm({
      title: `Delete ${tag}?`,
      body: group.length > 1 ? `${names} share this tag and will leave the register together.` : `${names} will leave the register. This can be undone only if you still have an export.`,
      confirmLabel: "Delete",
      run: async () => {
        for (const asset of group) await register.deleteAsset(asset.id);
        setPanel(null);
        setToast(`${tag} deleted`);
      },
    });
  }

  function askDeletePerson(person: Person) {
    const count = register.assets.filter((asset) => asset.personId === person.id).length;
    setConfirm({
      title: `Remove ${person.name}?`,
      body: count ? `${count} assigned ${count === 1 ? "device returns" : "devices return"} to stock.` : "They have no devices assigned.",
      confirmLabel: "Remove person",
      run: async () => {
        await register.deletePerson(person.id);
        setPanel(null);
        setToast(`${person.name} removed`);
      },
    });
  }

  function askDeleteLicense(license: License) {
    setConfirm({
      title: `Delete ${license.holder}?`,
      body: license.category ? `${license.category} will leave the licence list.` : "This subscription will leave the licence list.",
      confirmLabel: "Delete",
      run: async () => {
        await register.deleteLicense(license.id);
        setPanel(null);
        setToast(`${license.holder} deleted`);
      },
    });
  }

  function askDeleteCompany(company: Company) {
    const devices = register.assets.filter((asset) => asset.companyId === company.id).length;
    const staff = register.people.filter((person) => person.companyId === company.id).length;
    setConfirm({
      title: `Delete ${company.shortName}?`,
      body: `${staff} staff and ${devices} devices recorded under this company will be removed with it.`,
      confirmLabel: "Delete company",
      run: async () => {
        await register.deleteCompany(company.id);
        if (companyId === company.id) setCompanyId("all");
        setPanel(null);
        setToast(`${company.shortName} deleted`);
      },
    });
  }

  async function onImportFile(file: File) {
    try {
      const next = parseRegister(await file.text());
      setConfirm({
        title: "Replace the register?",
        body: `The saved register will switch to ${next.companies.length} companies and ${next.assets.length} devices from the file.`,
        confirmLabel: "Replace",
        run: async () => {
          await register.replaceAll(next);
          if (companyId !== "all" && !next.companies.some((company) => company.id === companyId)) setCompanyId("all");
          setPanel(null);
          setToast("Register imported");
        },
      });
    } catch (reason) {
      setToast(reason instanceof Error ? reason.message : "Could not read that file.");
    }
  }

  return (
    <div className="app">
      <Sidebar
        view={view}
        companyId={companyId}
        onView={setView}
        onCompany={setCompanyId}
        onHome={() => {
          setView("overview");
          setCompanyId("all");
        }}
        onAddCompany={() => setPanel({ kind: "company", company: null })}
        onExport={() => downloadRegister({ companies: register.companies, people: register.people, assets: register.assets, licenses: register.licenses })}
        onImportFile={(file) => void onImportFile(file)}
        user={user}
        onSignOut={onSignOut}
        onReset={() =>
          setConfirm({
            title: "Restore the sample register?",
            body: "The sample companies, people, and devices replace the saved register.",
            confirmLabel: "Restore sample",
            run: async () => {
              await register.resetDemo();
              setCompanyId("all");
              setPanel(null);
              setFilters(EMPTY_FILTERS);
              setToast("Sample register restored");
            },
          })
        }
      />
      <main className="main">
        {view === "overview" && (
          <Overview
            companyId={companyId}
            onSelectCompany={setCompanyId}
            onOpenAssets={(next) => {
              setFilters(next);
              setView("assets");
            }}
            onOpenPeople={() => setView("people")}
            onCreateAsset={() => setPanel({ kind: "asset", asset: null })}
            onCreatePerson={() => setPanel({ kind: "person", person: null })}
            onEditAsset={(asset) => setPanel({ kind: "asset", asset })}
          />
        )}
        {view === "assets" && (
          <Assets
            companyId={companyId}
            filters={filters}
            setFilters={setFilters}
            onCompany={setCompanyId}
            onCreate={() => setPanel({ kind: "asset", asset: null })}
            onEdit={(asset) => setPanel({ kind: "asset", asset })}
            onDelete={askDeleteSet}
          />
        )}
        {view === "people" && (
          <People
            companyId={companyId}
            onCreate={() => setPanel({ kind: "person", person: null })}
            onEdit={(person) => setPanel({ kind: "person", person })}
            onDelete={askDeletePerson}
            onEditAsset={(asset) => setPanel({ kind: "asset", asset })}
            onAddDevice={(person) => setPanel({ kind: "asset", asset: null, preset: { companyId: person.companyId, personId: person.id } })}
          />
        )}
        {view === "companies" && (
          <Companies
            companyId={companyId}
            onCreate={() => setPanel({ kind: "company", company: null })}
            onEdit={(company) => setPanel({ kind: "company", company })}
            onDelete={askDeleteCompany}
            onOpen={(id) => {
              setCompanyId(id);
              setView("assets");
            }}
          />
        )}
        {view === "licenses" && (
          <Licenses
            onCreate={() => setPanel({ kind: "license", license: null })}
            onEdit={(license) => setPanel({ kind: "license", license })}
            onDelete={askDeleteLicense}
          />
        )}
      </main>

      {panel?.kind === "asset" && (
        <AssetForm
          key={panel.asset?.id ?? "new-asset"}
          asset={panel.asset}
          preset={panel.preset}
          defaultCompanyId={defaultCompanyId}
          onClose={() => setPanel(null)}
          onDone={(message) => {
            setPanel(null);
            setToast(message);
          }}
          onDelete={panel.asset ? () => askDeleteAsset(panel.asset as Asset) : undefined}
        />
      )}
      {panel?.kind === "person" && (
        <PersonForm
          key={panel.person?.id ?? "new-person"}
          person={panel.person}
          defaultCompanyId={defaultCompanyId}
          onClose={() => setPanel(null)}
          onDone={(message) => {
            setPanel(null);
            setToast(message);
          }}
          onDelete={panel.person ? () => askDeletePerson(panel.person as Person) : undefined}
        />
      )}
      {panel?.kind === "company" && (
        <CompanyForm
          key={panel.company?.id ?? "new-company"}
          company={panel.company}
          onClose={() => setPanel(null)}
          onDone={(message) => {
            setPanel(null);
            setToast(message);
          }}
          onDelete={panel.company ? () => askDeleteCompany(panel.company as Company) : undefined}
        />
      )}
      {panel?.kind === "license" && (
        <LicenseForm
          key={panel.license?.id ?? "new-license"}
          license={panel.license}
          onClose={() => setPanel(null)}
          onDone={(message) => {
            setPanel(null);
            setToast(message);
          }}
          onDelete={panel.license ? () => askDeleteLicense(panel.license as License) : undefined}
        />
      )}

      {confirm && (
        <div className="confirm-wrap">
          <button type="button" className="backdrop" aria-label="Cancel" onClick={() => setConfirm(null)} />
          <div className="confirm" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
            <p className="kicker">Confirm</p>
            <h2 id="confirm-title">{confirm.title}</h2>
            <p>{confirm.body}</p>
            <div className="confirm-actions">
              <button type="button" className="btn ghost" onClick={() => setConfirm(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn danger-fill"
                onClick={() => {
                  const action = confirm.run;
                  setConfirm(null);
                  void Promise.resolve(action()).catch((reason) => setToast(saveMessage(reason)));
                }}
              >
                {confirm.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
