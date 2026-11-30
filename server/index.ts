import "./env";
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import path from "node:path";
import { clearCookie, openSession, readSession, requestIsSecure, sessionCookie, verifyLogin } from "./auth";
import { createRegister } from "./data";
import { openDatabase } from "./db";
import { HttpError } from "./errors";

const db = await openDatabase();
const register = createRegister(db);

const port = Number(process.env.PORT) || 8787;
const host = process.env.HOST?.trim() || "0.0.0.0";
const webRoot = path.resolve("dist");
const webReady = existsSync(path.join(webRoot, "index.html"));

const types: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const route = url.pathname.replace(/\/$/, "") || "/";
    const method = req.method ?? "GET";

    if (method === "GET" && route === "/api/health") {
      send(res, 200, { ok: true, database: db.engine });
      return;
    }
    if (method === "GET" && route === "/api/session") {
      send(res, 200, { user: readSession(req) });
      return;
    }
    if (method === "POST" && route === "/api/login") {
      const user = verifyLogin(await readBody(req));
      if (!user) throw new HttpError(401, "That mail ID or password is not recognised.");
      const secure = requestIsSecure(req);
      send(res, 200, { user }, { "Set-Cookie": sessionCookie(openSession(user), secure) });
      return;
    }
    if (method === "POST" && route === "/api/logout") {
      send(res, 200, { ok: true }, { "Set-Cookie": clearCookie(requestIsSecure(req)) });
      return;
    }
    if (route.startsWith("/api") && !readSession(req)) {
      throw new HttpError(401, "Sign in to use the register.");
    }
    if (method === "GET" && route === "/api/register") {
      send(res, 200, await register.read());
      return;
    }
    if (method === "PUT" && route === "/api/register") {
      send(res, 200, { version: 1, ...(await register.replace(await readBody(req))) });
      return;
    }
    if (method === "POST" && route === "/api/register/sample") {
      send(res, 200, { version: 1, ...(await register.restoreSample()) });
      return;
    }

    const companyId = idAfter(route, "/api/companies");
    if (companyId && method === "PATCH") {
      send(res, 200, { company: await register.updateCompany(companyId, await readBody(req)) });
      return;
    }
    if (companyId && method === "DELETE") {
      await register.deleteCompany(companyId);
      send(res, 200, { ok: true });
      return;
    }
    if (method === "POST" && route === "/api/companies") {
      send(res, 201, { company: await register.createCompany(await readBody(req)) });
      return;
    }

    const personId = idAfter(route, "/api/people");
    if (personId && method === "PATCH") {
      send(res, 200, { person: await register.updatePerson(personId, await readBody(req)) });
      return;
    }
    if (personId && method === "DELETE") {
      await register.deletePerson(personId);
      send(res, 200, { ok: true });
      return;
    }
    if (method === "POST" && route === "/api/people") {
      send(res, 201, { person: await register.createPerson(await readBody(req)) });
      return;
    }

    const assetId = idAfter(route, "/api/assets");
    if (assetId && method === "PATCH") {
      send(res, 200, { asset: await register.updateAsset(assetId, await readBody(req)) });
      return;
    }
    if (assetId && method === "DELETE") {
      await register.deleteAsset(assetId);
      send(res, 200, { ok: true });
      return;
    }
    if (method === "POST" && route === "/api/assets") {
      send(res, 201, { asset: await register.createAsset(await readBody(req)) });
      return;
    }

    const licenseId = idAfter(route, "/api/licenses");
    if (licenseId && method === "PATCH") {
      send(res, 200, { license: await register.updateLicense(licenseId, await readBody(req)) });
      return;
    }
    if (licenseId && method === "DELETE") {
      await register.deleteLicense(licenseId);
      send(res, 200, { ok: true });
      return;
    }
    if (method === "POST" && route === "/api/licenses") {
      send(res, 201, { license: await register.createLicense(await readBody(req)) });
      return;
    }

    if ((method === "GET" || method === "HEAD") && serveWeb(res, url.pathname, method)) return;

    send(res, 404, { error: "That address is not part of the register." });
  } catch (error) {
    if (error instanceof HttpError) {
      send(res, error.status, { error: error.message });
      return;
    }
    console.error(error);
    send(res, 500, { error: "The register could not complete that change." });
  }
});

server.listen(port, host, () => {
  const where = db.engine === "embedded" ? "embedded PostgreSQL in data/reglo" : "PostgreSQL";
  const shown = host === "0.0.0.0" ? "0.0.0.0" : host;
  console.log(`Reglo register listening on http://${shown}:${port} (${where})`);
});

function shutdown() {
  server.close();
  void db.close().finally(() => process.exit(0));
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

function serveWeb(res: ServerResponse, pathname: string, method: string) {
  if (!webReady || pathname.startsWith("/api")) return false;
  const requested = pathname === "/" ? "index.html" : decodeURIComponent(pathname.slice(1));
  if (requested.includes("\0")) return false;
  const file = path.resolve(webRoot, requested);
  const relative = path.relative(webRoot, file);
  if (relative.startsWith("..") || path.isAbsolute(relative)) return false;

  const target = existsSync(file) && statSync(file).isFile() ? file : path.extname(requested) ? "" : path.join(webRoot, "index.html");
  if (!target) {
    sendText(res, 404, "Not found.");
    return true;
  }
  const stat = statSync(target);
  const ext = path.extname(target).toLowerCase();
  res.writeHead(200, {
    "Content-Type": types[ext] ?? "application/octet-stream",
    "Content-Length": stat.size,
    "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=31536000, immutable",
  });
  if (method === "HEAD") {
    res.end();
    return true;
  }
  createReadStream(target).pipe(res);
  return true;
}

function idAfter(route: string, prefix: string) {
  if (!route.startsWith(`${prefix}/`)) return null;
  const id = decodeURIComponent(route.slice(prefix.length + 1));
  if (!id || id.includes("/")) return null;
  return id;
}

async function readBody(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > 6_000_000) throw new HttpError(413, "That upload is too large.");
    chunks.push(buffer);
  }
  if (size === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch {
    throw new HttpError(400, "That request was not valid JSON.");
  }
}

function send(res: ServerResponse, status: number, body: unknown, extra?: Record<string, string>) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
    "Cache-Control": "no-store",
    ...extra,
  });
  res.end(payload);
}

function sendText(res: ServerResponse, status: number, body: string) {
  res.writeHead(status, {
    "Content-Type": "text/plain; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
  });
  res.end(body);
}
