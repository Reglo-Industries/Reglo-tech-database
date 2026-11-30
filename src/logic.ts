import type { Asset, AssetDraft, Category, Company, Person, RegisterFile, RegisterState } from "./types";

export type Tone = "good" | "ink" | "warn" | "bad" | "mute";

export const CATEGORY_ORDER: Category[] = ["laptop", "mouse", "phone", "charger", "other"];

export const CATEGORY_LABEL: Record<Category, string> = {
  laptop: "Laptop",
  mouse: "Mouse",
  phone: "Phone",
  charger: "Charger",
  other: "Other",
};

export const COLORS = ["#9a4e2c", "#1e4d7b", "#34388a", "#1f6b45", "#6e3b4e", "#8a5a12", "#243028", "#3e5348"];

export type AssetFilters = {
  q: string;
  category: Category | "all";
  coverage: "all" | "amc" | "warranty" | "none" | "ended";
  antivirus: "all" | "installed" | "missing";
};

export const EMPTY_FILTERS: AssetFilters = {
  q: "",
  category: "all",
  coverage: "all",
  antivirus: "all",
};

export type SortKey = "updated" | "tag" | "name" | "person";
export type SortDir = "asc" | "desc";

export type CoverageInfo = {
  label: string;
  short: string;
  tone: Tone;
  ended: boolean;
  soon: boolean;
};

export function plural(count: number, singular: string, pluralLabel = `${singular}s`) {
  return `${count} ${count === 1 ? singular : pluralLabel}`;
}

export function monogramFrom(shortName: string, name: string) {
  const source = (shortName || name).replace(/[^A-Za-z0-9 ]/g, " ").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  const compact = source.replace(/[^A-Za-z0-9]/g, "");
  return (compact.slice(0, 2) || "CO").toUpperCase();
}

export function nextColor(companies: Company[]) {
  const used = new Set(companies.map((company) => company.color));
  return COLORS.find((color) => !used.has(color)) ?? COLORS[companies.length % COLORS.length];
}

export function sortCompanies(companies: Company[]) {
  return companies.slice().sort((a, b) => Number(b.isParent) - Number(a.isParent) || a.shortName.localeCompare(b.shortName));
}

export function daysUntil(isoDate: string) {
  if (!isoDate) return null;
  const then = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(then.getTime())) return null;
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((then.getTime() - start.getTime()) / 86_400_000);
}

export function formatDate(isoDate: string) {
  if (!isoDate) return "";
  const date = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function specLine(asset: Asset) {
  return [asset.cpu, asset.ram, asset.storage, asset.display].filter(Boolean).join(" · ");
}

export function coverageView(asset: Asset): CoverageInfo {
  if (asset.category !== "laptop") {
    return { label: "—", short: "—", tone: "mute", ended: false, soon: false };
  }
  if (asset.coverage === "none") {
    return { label: "No cover", short: "No cover", tone: "mute", ended: false, soon: false };
  }
  const kind = asset.coverage === "amc" ? "AMC" : "Warranty";
  const tone: Tone = asset.coverage === "amc" ? "good" : "ink";
  if (!asset.coverageUntil) {
    return { label: `${kind}, no end date`, short: `${kind} · no date`, tone: "warn", ended: false, soon: true };
  }
  const days = daysUntil(asset.coverageUntil);
  if (days === null) {
    return { label: kind, short: kind, tone, ended: false, soon: false };
  }
  if (days < 0) {
    return {
      label: `${kind} ended ${formatDate(asset.coverageUntil)}`,
      short: `${kind} ended`,
      tone: "bad",
      ended: true,
      soon: false,
    };
  }
  if (days <= 60) {
    return {
      label: `${kind} · ${days} days left`,
      short: `${kind} · ${days}d`,
      tone: "warn",
      ended: false,
      soon: true,
    };
  }
  return {
    label: `${kind} until ${formatDate(asset.coverageUntil)}`,
    short: kind,
    tone,
    ended: false,
    soon: false,
  };
}

export function antivirusView(asset: Asset): { label: string; tone: Tone } {
  if (asset.category !== "laptop") return { label: "—", tone: "mute" };
  if (asset.antivirus === "installed") return { label: "Installed", tone: "good" };
  return { label: "Missing", tone: "bad" };
}

export function attentionReasons(asset: Asset) {
  if (asset.category !== "laptop") return [];
  const reasons: { label: string; tone: Tone }[] = [];
  if (asset.antivirus !== "installed") reasons.push({ label: "Quick Heal missing", tone: "bad" });
  const cover = coverageView(asset);
  if (cover.ended) reasons.push({ label: cover.short, tone: "bad" });
  else if (asset.coverage === "none") reasons.push({ label: "No cover", tone: "warn" });
  else if (cover.soon) reasons.push({ label: cover.short, tone: "warn" });
  return reasons;
}

function attentionRank(reasons: { label: string; tone: Tone }[]) {
  if (reasons.some((reason) => reason.label === "Quick Heal missing")) return 3;
  if (reasons.some((reason) => reason.tone === "bad")) return 2;
  return 1;
}

export function attentionAssets(assets: Asset[]) {
  return assets
    .map((asset) => ({ asset, reasons: attentionReasons(asset) }))
    .filter((item) => item.reasons.length > 0)
    .sort((a, b) => attentionRank(b.reasons) - attentionRank(a.reasons) || a.asset.assetTag.localeCompare(b.asset.assetTag));
}

export function groupAssets(assets: Asset[]) {
  const order: string[] = [];
  const groups = new Map<string, Asset[]>();
  for (const asset of assets) {
    const list = groups.get(asset.assetTag);
    if (list) list.push(asset);
    else {
      order.push(asset.assetTag);
      groups.set(asset.assetTag, [asset]);
    }
  }
  return order.map((tag) =>
    groups.get(tag)!.slice().sort((a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) || a.name.localeCompare(b.name)),
  );
}

export function indexById<T extends { id: string }>(rows: T[]) {
  return new Map(rows.map((row) => [row.id, row]));
}

export function holderName(people: Map<string, Person>, personId: string | null) {
  if (!personId) return "In stock";
  return people.get(personId)?.name ?? "Unknown person";
}

export function normalizeAsset(draft: AssetDraft): AssetDraft {
  const base: AssetDraft = {
    ...draft,
    assetTag: draft.assetTag.trim().toUpperCase(),
    name: draft.name.trim(),
    serial: draft.serial.trim(),
    email: draft.email.trim(),
    password: draft.password.trim(),
    notes: draft.notes.trim(),
  };
  if (draft.category !== "laptop") {
    return {
      ...base,
      cpu: "",
      ram: "",
      storage: "",
      display: "",
      coverage: "none",
      coverageUntil: "",
      coverRef: "",
      antivirus: "not_applicable",
    };
  }
  return {
    ...base,
    cpu: draft.cpu.trim(),
    ram: draft.ram.trim(),
    storage: draft.storage.trim(),
    display: draft.display.trim(),
    coverageUntil: draft.coverage === "none" ? "" : draft.coverageUntil,
    coverRef: draft.coverage === "none" ? "" : draft.coverRef.trim(),
    antivirus: draft.antivirus === "installed" ? "installed" : "missing",
  };
}

export function summarize(assets: Asset[], people: Person[]) {
  const laptops = assets.filter((asset) => asset.category === "laptop");
  const active = (kind: "amc" | "warranty") =>
    laptops.filter((asset) => asset.coverage === kind && !coverageView(asset).ended).length;
  return {
    devices: assets.length,
    people: people.length,
    laptops: laptops.length,
    amc: active("amc"),
    warranty: active("warranty"),
    quickHealMissing: laptops.filter((asset) => asset.antivirus !== "installed").length,
    stock: assets.filter((asset) => !asset.personId).length,
  };
}

export function filterAssets(assets: Asset[], people: Person[], filters: AssetFilters) {
  const query = filters.q.trim().toLowerCase();
  return assets.filter((asset) => {
    if (filters.category !== "all" && asset.category !== filters.category) return false;
    const cover = coverageView(asset);
    if (filters.coverage === "ended" && !cover.ended) return false;
    if (filters.coverage === "amc" && !(asset.category === "laptop" && asset.coverage === "amc" && !cover.ended)) return false;
    if (filters.coverage === "warranty" && !(asset.category === "laptop" && asset.coverage === "warranty" && !cover.ended)) return false;
    if (filters.coverage === "none" && !(asset.category === "laptop" && asset.coverage === "none")) return false;
    if (filters.antivirus === "installed" && asset.antivirus !== "installed") return false;
    if (filters.antivirus === "missing" && !(asset.category === "laptop" && asset.antivirus !== "installed")) return false;
    if (!query) return true;
    const person = people.find((item) => item.id === asset.personId);
    const haystack = [asset.assetTag, asset.name, asset.serial, asset.email, asset.cpu, asset.ram, asset.storage, asset.display, asset.notes, asset.coverRef, person?.name, person?.designation, specLine(asset)]
      .join(" ")
      .toLowerCase();
    return haystack.includes(query);
  });
}

function sortValue(asset: Asset, people: Map<string, Person>, key: SortKey) {
  if (key === "tag") return asset.assetTag.toLowerCase();
  if (key === "name") return asset.name.toLowerCase();
  if (key === "person") return holderName(people, asset.personId).toLowerCase();
  return asset.updatedAt;
}

export function sortAssets(assets: Asset[], people: Map<string, Person>, key: SortKey, dir: SortDir) {
  const sign = dir === "asc" ? 1 : -1;
  return assets.slice().sort((a, b) => {
    const left = sortValue(a, people, key);
    const right = sortValue(b, people, key);
    if (left < right) return -1 * sign;
    if (left > right) return 1 * sign;
    return a.assetTag.localeCompare(b.assetTag);
  });
}

export function parseRegister(text: string): RegisterState {
  let parsed: RegisterFile;
  try {
    parsed = JSON.parse(text) as RegisterFile;
  } catch {
    throw new Error("That file is not a register export.");
  }
  if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.companies) || !Array.isArray(parsed.people) || !Array.isArray(parsed.assets)) {
    throw new Error("That file is not a Reglo register.");
  }
  if (parsed.companies.some((company) => !company.id || !company.name)) {
    throw new Error("A company in that file is missing a name.");
  }
  if (parsed.people.some((person) => !person.id || !person.name || !person.companyId)) {
    throw new Error("A person in that file is incomplete.");
  }
  if (parsed.assets.some((asset) => !asset.id || !asset.assetTag || !asset.companyId)) {
    throw new Error("A device in that file is incomplete.");
  }
  const licenses = Array.isArray(parsed.licenses) ? parsed.licenses : [];
  return {
    companies: parsed.companies,
    people: parsed.people,
    assets: parsed.assets,
    licenses,
  };
}

export function downloadRegister(state: RegisterState) {
  const file: RegisterFile = {
    version: 1,
    exportedAt: new Date().toISOString(),
    ...state,
  };
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `reglo-register-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
