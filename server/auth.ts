import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { IncomingMessage } from "node:http";

export type SessionUser = {
  email: string;
  name: string;
  role: "superadmin";
};

const ADMIN_EMAIL = "itsupport@reglo.in";
const PASSWORD_SALT = Buffer.from("/gWRWz6uZsqJBwqFcrVAGg==", "base64");
const PASSWORD_HASH = Buffer.from("cAGD7SNAWF267XjK6ibnAXklDShN6DyFZTnQBjURt14=", "base64");
const COOKIE = "reglo_session";
const DAY = 24 * 60 * 60;
const sessionSecret = process.env.SESSION_SECRET || randomBytes(32).toString("base64url");

export function verifyLogin(input: unknown): SessionUser | null {
  if (!input || typeof input !== "object") return null;
  const row = input as { email?: unknown; password?: unknown };
  const email = typeof row.email === "string" ? row.email.trim().toLowerCase() : "";
  const password = typeof row.password === "string" ? row.password : "";
  if (email !== ADMIN_EMAIL || !passwordMatches(password)) return null;
  return { email: ADMIN_EMAIL, name: "IT Support", role: "superadmin" };
}

export function openSession(user: SessionUser) {
  const body = Buffer.from(JSON.stringify({ ...user, exp: Date.now() + 14 * DAY * 1000 })).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function readSession(req: IncomingMessage): SessionUser | null {
  const token = cookieValue(req, COOKIE);
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  const expected = sign(body);
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionUser & { exp?: number };
    if (parsed.email !== ADMIN_EMAIL || parsed.role !== "superadmin" || typeof parsed.exp !== "number" || parsed.exp < Date.now()) return null;
    return { email: ADMIN_EMAIL, name: "IT Support", role: "superadmin" };
  } catch {
    return null;
  }
}

export function sessionCookie(token: string, secure: boolean) {
  return `${COOKIE}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${14 * DAY}${secure ? "; Secure" : ""}`;
}

export function clearCookie(secure: boolean) {
  return `${COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure ? "; Secure" : ""}`;
}

export function requestIsSecure(req: IncomingMessage) {
  const forwarded = req.headers["x-forwarded-proto"];
  const proto = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  return proto === "https";
}

function sign(body: string) {
  return createHmac("sha256", sessionSecret).update(body).digest("base64url");
}

function passwordMatches(password: string) {
  const hash = scryptSync(password, PASSWORD_SALT, PASSWORD_HASH.length);
  return hash.length === PASSWORD_HASH.length && timingSafeEqual(hash, PASSWORD_HASH);
}

function cookieValue(req: IncomingMessage, name: string) {
  const header = req.headers.cookie;
  if (!header) return "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}
