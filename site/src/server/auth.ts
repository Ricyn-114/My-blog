import "server-only";
import { cookies, headers } from "next/headers";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { notFound, redirect } from "next/navigation";
import { db } from "./db";
import { captchaCookie, consumeCaptcha } from "./captcha";

const cookie = "ricyn-author";
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
const lifetime = 12 * 60 * 60;

function canonicalOrigin() {
  const host = process.env.VERCEL_ENV === "production"
    ? process.env.VERCEL_PROJECT_PRODUCTION_URL : process.env.VERCEL_URL;
  return process.env.RICYN_SITE_ORIGIN ?? (process.env.VERCEL === "1" && host ? "https://" + host : undefined);
}

export function hosted() {
  return process.env.VERCEL === "1" || process.env.RICYN_SITE_ORIGIN !== undefined;
}

async function allowed(write: boolean) {
  const h = await headers();
  const host = h.get("host") ?? "";
  const origin = h.get("origin");
  const configured = canonicalOrigin();
  if (configured === undefined) {
    return !hosted() && /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host) &&
      (!write || origin === "http://" + host);
  }
  // Require one canonical HTTPS origin. Never derive it from proxy headers.
  try {
    const url = new URL(configured);
    return url.protocol === "https:" && url.origin === configured &&
      !/[*,]/.test(url.hostname) && host === url.host &&
      ((!write && origin === null) || origin === configured);
  } catch {
    return false;
  }
}

export async function localOnly(write = false) {
  if (!(await allowed(write))) notFound();
}

export async function signedIn() {
  const raw = (await cookies()).get(cookie)?.value;
  if (!raw || !(await allowed(false))) return false;
  const session = await db.session.findUnique({ where: { digest: digest(raw) } });
  return !!session && session.expiresAt.getTime() > Date.now();
}

export async function requireAuthor(write = false) {
  await localOnly(write);
  if (!(await signedIn())) redirect("/admin");
}

function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (err, key) => err ? reject(err) : resolve(key)));
}

const locked = "尝试过多，请 60 秒后再试。";
const changed = "账号状态已变化，请刷新页面。";

export async function enter(password: string, setup: boolean, captcha = "") {
  await localOnly(true);
  if (setup && hosted()) return "请在服务器上设置站长密码。";
  const jar = await cookies();
  const check = setup ? "ok" : await consumeCaptcha(jar.get(captchaCookie)?.value, captcha);
  if (check === "missing") return "验证码已失效，请输入新验证码。";
  const owner = await db.author.findUnique({ where: { id: 1 } });
  if (setup === !!owner) return changed;
  if (!password || password.length > 128) return "请填写有效密码。";
  let passwordHash: string;
  let error: string | undefined;
  if (!owner) {
    if (Array.from(password.trim()).length < 15) return "请至少输入 15 个字符。";
    const salt = randomBytes(16).toString("hex");
    const key = await derive(password, salt);
    passwordHash = salt + ":" + key.toString("hex");
  } else {
    if (owner.retryAt && owner.retryAt.getTime() > Date.now()) return locked;
    passwordHash = owner.passwordHash;
    const [salt, stored] = owner.passwordHash.split(":");
    if (check === "wrong") error = "验证码不正确，请重试。";
    else if (!timingSafeEqual(await derive(password, salt), Buffer.from(stored, "hex"))) {
      error = "密码不正确，请重试。";
    }
  }
  const raw = randomBytes(32).toString("hex");
  const result = await db.$transaction(async tx => {
    // Serialize updates after scrypt. A concurrent reset or lock invalidates this attempt.
    if (!owner) {
      await tx.author.create({ data: { id: 1, passwordHash } });
    } else {
      const updated = await tx.author.updateMany({
        where: { id: 1, passwordHash, OR: [{ retryAt: null }, { retryAt: { lte: new Date() } }] },
        data: { failures: error ? { increment: 1 } : 0, retryAt: null },
      });
      if (!updated.count) return changed;
      if (error) {
        const limited = await tx.author.updateMany({
          where: { id: 1, failures: { gte: 5 } },
          data: { failures: 0, retryAt: new Date(Date.now() + 60_000) },
        });
        return limited.count ? locked : error;
      }
    }
    await tx.session.deleteMany({ where: { expiresAt: { lte: new Date() } } });
    await tx.session.create({ data: { digest: digest(raw), expiresAt: new Date(Date.now() + lifetime * 1000) } });
  }).catch(e => {
    if (e.code === "P2002") return changed;
    throw e;
  });
  if (result) return result;
  jar.delete("ricyn-preview");
  jar.set(cookie, raw, { httpOnly: true, sameSite: "strict", secure: hosted(), path: "/", maxAge: lifetime });
}

export async function leave() {
  const jar = await cookies();
  const raw = jar.get(cookie)?.value;
  if (raw) await db.session.deleteMany({ where: { digest: digest(raw) } });
  jar.delete("ricyn-preview");
  jar.set(cookie, "", { httpOnly: true, sameSite: "strict", secure: hosted(), path: "/", maxAge: 0 });
}
