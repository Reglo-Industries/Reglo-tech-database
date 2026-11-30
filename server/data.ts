import { randomUUID } from "node:crypto";
import { CATEGORY_LABEL, normalizeAsset } from "../src/logic";
import { cloneSeed } from "../src/seed";
import type { Antivirus, Asset, AssetDraft, Category, Company, CompanyDraft, Coverage, License, LicenseDraft, Person, PersonDraft, RegisterState } from "../src/types";
import type { Database, Sql } from "./db";
import { HttpError } from "./errors";

const CATEGORIES = new Set<Category>(["laptop", "mouse", "phone", "charger", "other"]);
const COVERAGE = new Set<Coverage>(["amc", "warranty", "none"]);

type CompanyRow = {
  id: string;
  name: string;
  short_name: string;
  monogram: string;
  is_parent: boolean | string;
  color: string;
  logo_data_url: string | null;
  updated_at: Date | string;
};

type PersonRow = {
  id: string;
  company_id: string;
  name: string;
  designation: string;
  updated_at: Date | string;
};

type AssetRow = {
  id: string;
  company_id: string;
  person_id: string | null;
  asset_tag: string;
  category: Category;
  name: string;
  serial: string;
  cpu: string;
  ram: string;
  storage: string;
  display: string;
  coverage: Coverage;
  coverage_until: string;
  cover_ref: string;
  antivirus: Antivirus;
  email: string;
  password: string;
  notes: string;
  updated_at: Date | string;
};

export function createRegister(db: Database) {
  return {
    async read() {
      const state = await fetchState(db);
      return { version: 1 as const, ...state };
    },
    createCompany(input: unknown) {
      return db.tx(async (sql) => {
        const draft = cleanCompany(input);
        const id = randomUUID();
        const updatedAt = new Date().toISOString();
        if (draft.isParent) await clearParent(sql);
        const row = await insertCompany(sql, { ...draft, id, updatedAt });
        return mapCompany(row);
      });
    },
    updateCompany(id: string, input: unknown) {
      return db.tx(async (sql) => {
        const draft = cleanCompany(input);
        const updatedAt = new Date().toISOString();
        if (draft.isParent) await clearParent(sql, id);
        const result = await sql.query<CompanyRow>(
          `UPDATE companies
           SET name = $2, short_name = $3, monogram = $4, is_parent = $5, color = $6, logo_data_url = $7, updated_at = $8
           WHERE id = $1
           RETURNING *`,
          [id, draft.name, draft.shortName, draft.monogram, draft.isParent, draft.color, draft.logoDataUrl, updatedAt],
        );
        const row = result.rows[0];
        if (!row) throw new HttpError(404, "That company is not on the register.");
        return mapCompany(row);
      });
    },
    async deleteCompany(id: string) {
      const result = await db.query<{ id: string }>("DELETE FROM companies WHERE id = $1 RETURNING id", [id]);
      if (!result.rows[0]) throw new HttpError(404, "That company is not on the register.");
    },
    createPerson(input: unknown) {
      return db.tx(async (sql) => {
        const person = await insertPerson(sql, cleanPerson(input));
        return person;
      });
    },
    updatePerson(id: string, input: unknown) {
      return db.tx(async (sql) => {
        const draft = cleanPerson(input);
        await requireCompany(sql, draft.companyId);
        const previous = await sql.query<{ company_id: string }>("SELECT company_id FROM people WHERE id = $1", [id]);
        if (!previous.rows[0]) throw new HttpError(404, "That person is not on the register.");
        const updatedAt = new Date().toISOString();
        const result = await sql.query<PersonRow>(
          `UPDATE people SET company_id = $2, name = $3, designation = $4, updated_at = $5 WHERE id = $1 RETURNING *`,
          [id, draft.companyId, draft.name, draft.designation, updatedAt],
        );
        if (previous.rows[0].company_id !== draft.companyId) {
          await sql.query("UPDATE assets SET company_id = $1, updated_at = $2 WHERE person_id = $3", [draft.companyId, updatedAt, id]);
        }
        const saved = result.rows[0];
        if (!saved) throw new HttpError(404, "That person is not on the register.");
        return mapPerson(saved);
      });
    },
    async deletePerson(id: string) {
      await db.tx(async (sql) => {
        const updatedAt = new Date().toISOString();
        await sql.query("UPDATE assets SET person_id = NULL, updated_at = $2 WHERE person_id = $1", [id, updatedAt]);
        const result = await sql.query<{ id: string }>("DELETE FROM people WHERE id = $1 RETURNING id", [id]);
        if (!result.rows[0]) throw new HttpError(404, "That person is not on the register.");
      });
    },
    createAsset(input: unknown) {
      return db.tx(async (sql) => {
        const row = asRecord(input, "A device");
        const created = await maybeCreatePerson(sql, row, text(row.companyId).trim());
        const draft = cleanAsset({ ...row, personId: created?.id ?? row.personId, companyId: text(row.companyId).trim() });
        await assertAssetLinks(sql, draft);
        await assertTagFree(sql, draft.assetTag, draft.category);
        const asset = await insertAsset(sql, draft);
        await alignTag(sql, draft.assetTag, draft.companyId, draft.personId, asset.updatedAt);
        return asset;
      });
    },
    updateAsset(id: string, input: unknown) {
      return db.tx(async (sql) => {
        const existing = await sql.query<{ id: string }>("SELECT id FROM assets WHERE id = $1", [id]);
        if (!existing.rows[0]) throw new HttpError(404, "That device is not on the register.");
        const draft = cleanAsset(input);
        await assertAssetLinks(sql, draft);
        await assertTagFree(sql, draft.assetTag, draft.category, id);
        const updatedAt = new Date().toISOString();
        const result = await sql.query<AssetRow>(
          `UPDATE assets SET
             company_id = $2, person_id = $3, asset_tag = $4, category = $5, name = $6, serial = $7,
             cpu = $8, ram = $9, storage = $10, display = $11, coverage = $12, coverage_until = $13,
             cover_ref = $14, antivirus = $15, notes = $16, email = $17, password = $18, updated_at = $19
           WHERE id = $1
           RETURNING *`,
          [
            id,
            draft.companyId,
            draft.personId,
            draft.assetTag,
            draft.category,
            draft.name,
            draft.serial,
            draft.cpu,
            draft.ram,
            draft.storage,
            draft.display,
            draft.coverage,
            draft.coverageUntil,
            draft.coverRef,
            draft.antivirus,
            draft.notes,
            draft.email,
            draft.password,
            updatedAt,
          ],
        );
        await alignTag(sql, draft.assetTag, draft.companyId, draft.personId, updatedAt);
        const saved = result.rows[0];
        if (!saved) throw new HttpError(404, "That device is not on the register.");
        return mapAsset(saved);
      });
    },
    async deleteAsset(id: string) {
      const result = await db.query<{ id: string }>("DELETE FROM assets WHERE id = $1 RETURNING id", [id]);
      if (!result.rows[0]) throw new HttpError(404, "That device is not on the register.");
    },
    createLicense(input: unknown) {
      return db.tx(async (sql) => {
        const draft = cleanLicense(input);
        const order = await sql.query<{ next: number | string }>("SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM licenses");
        const license: License = {
          ...draft,
          sortOrder: Number(order.rows[0]?.next ?? 1),
          id: randomUUID(),
          updatedAt: new Date().toISOString(),
        };
        await insertLicenseRow(sql, license);
        return license;
      });
    },
    updateLicense(id: string, input: unknown) {
      return db.tx(async (sql) => {
        const existing = await sql.query<LicenseRow>("SELECT * FROM licenses WHERE id = $1", [id]);
        const current = existing.rows[0];
        if (!current) throw new HttpError(404, "That licence is not on the register.");
        const draft = cleanLicense(input);
        const updatedAt = new Date().toISOString();
        const result = await sql.query<LicenseRow>(
          `UPDATE licenses
           SET holder = $2, category = $3, plan = $4, seats = $5, amount = $6, expires_on = $7, card = $8, updated_at = $9
           WHERE id = $1
           RETURNING *`,
          [id, draft.holder, draft.category, draft.plan, draft.seats, draft.amount, draft.expiresOn, draft.card, updatedAt],
        );
        const saved = result.rows[0];
        if (!saved) throw new HttpError(404, "That licence is not on the register.");
        return mapLicense(saved);
      });
    },
    async deleteLicense(id: string) {
      const result = await db.query<{ id: string }>("DELETE FROM licenses WHERE id = $1 RETURNING id", [id]);
      if (!result.rows[0]) throw new HttpError(404, "That licence is not on the register.");
    },
    replace(input: unknown) {
      return db.tx(async (sql) => {
        const next = cleanRegister(input);
        await sql.query("DELETE FROM assets");
        await sql.query("DELETE FROM people");
        await sql.query("DELETE FROM companies");
        for (const company of next.companies) await insertCompany(sql, company);
        for (const person of next.people) await insertPersonRow(sql, person);
        for (const asset of next.assets) await insertAssetRow(sql, asset);
        if (next.licenses) {
          await sql.query("DELETE FROM licenses");
          for (const license of next.licenses) await insertLicenseRow(sql, license);
        }
        return fetchState(sql);
      });
    },
    restoreSample() {
      return db.tx(async (sql) => {
        const next = cloneSeed();
        await sql.query("DELETE FROM assets");
        await sql.query("DELETE FROM people");
        await sql.query("DELETE FROM companies");
        for (const company of next.companies) await insertCompany(sql, company);
        for (const person of next.people) await insertPersonRow(sql, person);
        for (const asset of next.assets) await insertAssetRow(sql, asset);
        return fetchState(sql);
      });
    },
  };
}

async function fetchState(sql: Sql): Promise<RegisterState> {
  const companies = await sql.query<CompanyRow>("SELECT * FROM companies ORDER BY is_parent DESC, short_name ASC");
  const people = await sql.query<PersonRow>("SELECT * FROM people ORDER BY name ASC");
  const assets = await sql.query<AssetRow>("SELECT * FROM assets ORDER BY updated_at DESC");
  const licenses = await sql.query<LicenseRow>("SELECT * FROM licenses ORDER BY sort_order ASC, holder ASC");
  return {
    companies: companies.rows.map(mapCompany),
    people: people.rows.map(mapPerson),
    assets: assets.rows.map(mapAsset),
    licenses: licenses.rows.map(mapLicense),
  };
}

async function clearParent(sql: Sql, exceptId?: string) {
  if (exceptId) {
    await sql.query("UPDATE companies SET is_parent = false WHERE is_parent AND id <> $1", [exceptId]);
    return;
  }
  await sql.query("UPDATE companies SET is_parent = false WHERE is_parent");
}

async function requireCompany(sql: Sql, companyId: string) {
  const result = await sql.query<{ id: string }>("SELECT id FROM companies WHERE id = $1", [companyId]);
  if (!result.rows[0]) throw new HttpError(400, "That company is not on the register.");
}

async function assertAssetLinks(sql: Sql, draft: AssetDraft) {
  await requireCompany(sql, draft.companyId);
  if (!draft.personId) return;
  const person = await sql.query<{ company_id: string }>("SELECT company_id FROM people WHERE id = $1", [draft.personId]);
  if (!person.rows[0]) throw new HttpError(400, "That person is not on the register.");
  if (person.rows[0].company_id !== draft.companyId) throw new HttpError(400, "That person is not in this company.");
}

async function assertTagFree(sql: Sql, tag: string, category: Category, exceptId?: string) {
  const result = await sql.query<{ id: string }>("SELECT id FROM assets WHERE asset_tag = $1 AND category = $2 AND id <> $3", [tag, category, exceptId ?? ""]);
  if (result.rows[0]) throw new HttpError(409, `${tag} already has a ${CATEGORY_LABEL[category].toLowerCase()}.`);
}

async function alignTag(sql: Sql, tag: string, companyId: string, personId: string | null, updatedAt: string) {
  await sql.query(
    "UPDATE assets SET company_id = $2, person_id = $3, updated_at = $4 WHERE asset_tag = $1 AND (company_id <> $2 OR person_id IS DISTINCT FROM $3)",
    [tag, companyId, personId, updatedAt],
  );
}

async function maybeCreatePerson(sql: Sql, row: Record<string, unknown>, companyId: string) {
  if (!row.newPerson || typeof row.newPerson !== "object" || Array.isArray(row.newPerson)) return null;
  const person = row.newPerson as Record<string, unknown>;
  const name = text(person.name).trim();
  if (!name) throw new HttpError(400, "Enter the person's name.");
  return insertPerson(sql, { companyId, name, designation: text(person.designation).trim() });
}

async function insertPerson(sql: Sql, draft: PersonDraft) {
  await requireCompany(sql, draft.companyId);
  const person: Person = { ...draft, id: randomUUID(), updatedAt: new Date().toISOString() };
  const row = await insertPersonRow(sql, person);
  return mapPerson(row);
}

async function insertCompany(sql: Sql, company: Company) {
  const result = await sql.query<CompanyRow>(
    `INSERT INTO companies (id, name, short_name, monogram, is_parent, color, logo_data_url, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [company.id, company.name, company.shortName, company.monogram, company.isParent, company.color, company.logoDataUrl, company.updatedAt],
  );
  return result.rows[0];
}

async function insertPersonRow(sql: Sql, person: Person) {
  const result = await sql.query<PersonRow>(
    `INSERT INTO people (id, company_id, name, designation, updated_at)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [person.id, person.companyId, person.name, person.designation, person.updatedAt],
  );
  return result.rows[0];
}

async function insertAsset(sql: Sql, draft: AssetDraft) {
  const asset: Asset = { ...draft, id: randomUUID(), updatedAt: new Date().toISOString() };
  const row = await insertAssetRow(sql, asset);
  return mapAsset(row);
}

async function insertAssetRow(sql: Sql, asset: Asset) {
  const result = await sql.query<AssetRow>(
    `INSERT INTO assets (
       id, company_id, person_id, asset_tag, category, name, serial, cpu, ram, storage, display,
       coverage, coverage_until, cover_ref, antivirus, notes, email, password, updated_at
     ) VALUES (
       $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19
     )
     RETURNING *`,
    [
      asset.id,
      asset.companyId,
      asset.personId,
      asset.assetTag,
      asset.category,
      asset.name,
      asset.serial,
      asset.cpu,
      asset.ram,
      asset.storage,
      asset.display,
      asset.coverage,
      asset.coverageUntil,
      asset.coverRef,
      asset.antivirus,
      asset.notes,
      asset.email,
      asset.password,
      asset.updatedAt,
    ],
  );
  return result.rows[0];
}

function cleanRegister(input: unknown): Omit<RegisterState, "licenses"> & { licenses: License[] | null } {
  const row = asRecord(input, "That file");
  if (row.version !== 1 || !Array.isArray(row.companies) || !Array.isArray(row.people) || !Array.isArray(row.assets)) {
    throw new HttpError(400, "That file is not a Reglo register.");
  }
  const replaceLicenses = Array.isArray(row.licenses);
  const companies = row.companies.map((item) => {
    const record = asRecord(item, "A company");
    const id = requireId(record.id, "A company in that file is missing a name.");
    return { ...cleanCompany(record), id, updatedAt: keptStamp(record.updatedAt) };
  });
  if (companies.filter((company) => company.isParent).length > 1) {
    throw new HttpError(400, "Only one company can be the parent.");
  }
  const companyIds = new Set(companies.map((company) => company.id));
  if (companyIds.size !== companies.length) throw new HttpError(400, "Two companies in that file share an id.");

  const people = row.people.map((item) => {
    const record = asRecord(item, "A person");
    const id = requireId(record.id, "A person in that file is incomplete.");
    const draft = cleanPerson(record);
    if (!companyIds.has(draft.companyId)) throw new HttpError(400, "A person is assigned to a company that is not in the file.");
    return { ...draft, id, updatedAt: keptStamp(record.updatedAt) };
  });
  const personIds = new Set(people.map((person) => person.id));
  if (personIds.size !== people.length) throw new HttpError(400, "Two people in that file share an id.");
  const personCompany = new Map(people.map((person) => [person.id, person.companyId]));

  const assets = row.assets.map((item) => {
    const record = asRecord(item, "A device");
    const id = requireId(record.id, "A device in that file is incomplete.");
    const draft = cleanAsset(record);
    if (!companyIds.has(draft.companyId)) throw new HttpError(400, "A device is assigned to a company that is not in the file.");
    if (draft.personId && personCompany.get(draft.personId) !== draft.companyId) {
      throw new HttpError(400, "A device is assigned to a person outside its company.");
    }
    return { ...draft, id, updatedAt: keptStamp(record.updatedAt) };
  });
  const assetIds = new Set(assets.map((asset) => asset.id));
  if (assetIds.size !== assets.length) throw new HttpError(400, "Two devices in that file share an id.");
  const tags = new Set<string>();
  for (const asset of assets) {
    const key = `${asset.assetTag}\n${asset.category}`;
    if (tags.has(key)) throw new HttpError(400, `${asset.assetTag} already has a ${CATEGORY_LABEL[asset.category].toLowerCase()}.`);
    tags.add(key);
  }

  const licenses = replaceLicenses
    ? (row.licenses as unknown[]).map((item) => {
        const record = asRecord(item, "A licence");
        const id = requireId(record.id, "A licence in that file is incomplete.");
        return { ...cleanLicense(record), id, sortOrder: numberValue(record.sortOrder), updatedAt: keptStamp(record.updatedAt) };
      })
    : null;
  if (licenses) {
    const licenseIds = new Set(licenses.map((license) => license.id));
    if (licenseIds.size !== licenses.length) throw new HttpError(400, "Two licences in that file share an id.");
  }
  return { companies, people, assets, licenses };
}

function cleanCompany(input: unknown): CompanyDraft {
  const row = asRecord(input, "A company");
  const name = text(row.name).trim();
  if (!name) throw new HttpError(400, "Enter the company name.");
  const shortName = (text(row.shortName).trim() || name.split(/\s+/)[0] || name).trim();
  const monogram = (text(row.monogram).trim() || shortName.slice(0, 2)).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 3) || "CO";
  const color = text(row.color).trim().toLowerCase();
  if (!/^#[0-9a-f]{6}$/.test(color)) throw new HttpError(400, "Choose a mark colour.");
  let logoDataUrl: string | null = null;
  if (typeof row.logoDataUrl === "string" && row.logoDataUrl.length > 0) {
    if (!row.logoDataUrl.startsWith("data:image/") || row.logoDataUrl.length > 1_500_000) {
      throw new HttpError(400, "That logo is too large.");
    }
    logoDataUrl = row.logoDataUrl;
  }
  return { name, shortName, monogram, isParent: row.isParent === true, color, logoDataUrl };
}

function cleanPerson(input: unknown): PersonDraft {
  const row = asRecord(input, "A person");
  const name = text(row.name).trim();
  if (!name) throw new HttpError(400, "Enter the person's name.");
  const companyId = text(row.companyId).trim();
  if (!companyId) throw new HttpError(400, "Choose a company.");
  return { companyId, name, designation: text(row.designation).trim() };
}

function cleanAsset(input: unknown): AssetDraft {
  const row = asRecord(input, "A device");
  const category = text(row.category);
  if (!CATEGORIES.has(category as Category)) throw new HttpError(400, "Choose a device type.");
  const coverage = text(row.coverage) || "none";
  if (!COVERAGE.has(coverage as Coverage)) throw new HttpError(400, "Choose the cover for this laptop.");
  const companyId = text(row.companyId).trim();
  if (!companyId) throw new HttpError(400, "Choose a company.");
  const personId = typeof row.personId === "string" && row.personId.trim() ? row.personId.trim() : null;
  const draft = normalizeAsset({
    companyId,
    personId,
    assetTag: text(row.assetTag),
    category: category as Category,
    name: text(row.name),
    serial: text(row.serial),
    cpu: text(row.cpu),
    ram: text(row.ram),
    storage: text(row.storage),
    display: text(row.display),
    coverage: coverage as Coverage,
    coverageUntil: text(row.coverageUntil),
    coverRef: text(row.coverRef),
    antivirus: (text(row.antivirus) || "missing") as Antivirus,
    email: text(row.email),
    password: text(row.password),
    notes: text(row.notes),
  });
  if (!draft.assetTag) throw new HttpError(400, "Enter the asset tag.");
  if (!draft.name) throw new HttpError(400, "Enter the device name.");
  if (draft.category === "laptop" && draft.coverage !== "none" && !/^\d{4}-\d{2}-\d{2}$/.test(draft.coverageUntil)) {
    throw new HttpError(400, "Enter the date the cover ends.");
  }
  return draft;
}

function mapCompany(row: CompanyRow): Company {
  return {
    id: row.id,
    name: row.name,
    shortName: row.short_name,
    monogram: row.monogram,
    isParent: row.is_parent === true || row.is_parent === "t" || row.is_parent === "true",
    color: row.color,
    logoDataUrl: row.logo_data_url,
    updatedAt: iso(row.updated_at),
  };
}

function mapPerson(row: PersonRow): Person {
  return {
    id: row.id,
    companyId: row.company_id,
    name: row.name,
    designation: row.designation,
    updatedAt: iso(row.updated_at),
  };
}

type LicenseRow = {
  id: string;
  holder: string;
  category: string;
  plan: string;
  seats: string;
  amount: string;
  expires_on: string;
  card: string;
  sort_order: number | string;
  updated_at: Date | string;
};

function cleanLicense(input: unknown): LicenseDraft {
  const row = asRecord(input, "A licence");
  const holder = text(row.holder).trim();
  if (!holder) throw new HttpError(400, "Enter the company or service.");
  return {
    holder,
    category: text(row.category).trim(),
    plan: text(row.plan).trim(),
    seats: text(row.seats).trim(),
    amount: text(row.amount).trim(),
    expiresOn: text(row.expiresOn).trim(),
    card: text(row.card).trim(),
  };
}

function mapLicense(row: LicenseRow): License {
  return {
    id: row.id,
    holder: row.holder,
    category: row.category ?? "",
    plan: row.plan ?? "",
    seats: row.seats ?? "",
    amount: row.amount ?? "",
    expiresOn: row.expires_on ?? "",
    card: row.card ?? "",
    sortOrder: Number(row.sort_order) || 0,
    updatedAt: iso(row.updated_at),
  };
}

async function insertLicenseRow(sql: Sql, license: License) {
  await sql.query(
    `INSERT INTO licenses (id, holder, category, plan, seats, amount, expires_on, card, sort_order, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [license.id, license.holder, license.category, license.plan, license.seats, license.amount, license.expiresOn, license.card, license.sortOrder, license.updatedAt],
  );
}

function numberValue(value: unknown) {
  const parsed = typeof value === "number" ? value : Number(text(value));
  return Number.isFinite(parsed) ? parsed : 0;
}

function mapAsset(row: AssetRow): Asset {
  return {
    id: row.id,
    companyId: row.company_id,
    personId: row.person_id,
    assetTag: row.asset_tag,
    category: row.category,
    name: row.name,
    serial: row.serial,
    cpu: row.cpu,
    ram: row.ram,
    storage: row.storage,
    display: row.display,
    coverage: row.coverage,
    coverageUntil: row.coverage_until ?? "",
    coverRef: row.cover_ref,
    antivirus: row.antivirus,
    email: row.email ?? "",
    password: row.password ?? "",
    notes: row.notes ?? "",
    updatedAt: iso(row.updated_at),
  };
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new HttpError(400, `${label} is incomplete.`);
  return value as Record<string, unknown>;
}

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function requireId(value: unknown, message: string) {
  if (typeof value !== "string" || !value.trim() || value.length > 80) throw new HttpError(400, message);
  return value.trim();
}

function keptStamp(value: unknown) {
  if (typeof value === "string" && !Number.isNaN(Date.parse(value))) return new Date(value).toISOString();
  return new Date().toISOString();
}

function iso(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}
