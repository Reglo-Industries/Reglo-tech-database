export type View = "overview" | "assets" | "people" | "companies" | "licenses";

export type Category = "laptop" | "mouse" | "phone" | "charger" | "other";

export type Coverage = "amc" | "warranty" | "none";

export type Antivirus = "installed" | "missing" | "not_applicable";

export type Company = {
  id: string;
  name: string;
  shortName: string;
  monogram: string;
  isParent: boolean;
  color: string;
  logoDataUrl: string | null;
  updatedAt: string;
};

export type Person = {
  id: string;
  companyId: string;
  name: string;
  designation: string;
  updatedAt: string;
};

export type Asset = {
  id: string;
  companyId: string;
  personId: string | null;
  assetTag: string;
  category: Category;
  name: string;
  serial: string;
  cpu: string;
  ram: string;
  storage: string;
  display: string;
  coverage: Coverage;
  coverageUntil: string;
  coverRef: string;
  antivirus: Antivirus;
  email: string;
  password: string;
  notes: string;
  updatedAt: string;
};

export type License = {
  id: string;
  holder: string;
  category: string;
  plan: string;
  seats: string;
  amount: string;
  expiresOn: string;
  card: string;
  sortOrder: number;
  updatedAt: string;
};

export type RegisterState = {
  companies: Company[];
  people: Person[];
  assets: Asset[];
  licenses: License[];
};

export type RegisterFile = RegisterState & {
  version: 1;
  exportedAt?: string;
};

export type CompanyDraft = Omit<Company, "id" | "updatedAt">;
export type PersonDraft = Omit<Person, "id" | "updatedAt">;
export type AssetDraft = Omit<Asset, "id" | "updatedAt">;
export type LicenseDraft = Omit<License, "id" | "updatedAt" | "sortOrder">;

export type AssetPreset = {
  companyId?: string;
  personId?: string;
  category?: Category;
};
