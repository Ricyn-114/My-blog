import "server-only";
import { randomBytes, randomInt } from "node:crypto";
import sharp from "sharp";
import { db, postgres } from "./db";

export const captchaCookie = "ricyn-captcha";
export const captchaLifetime = 120;

// Route handlers and actions share this bounded store in the single Node server.
// A restart invalidates open challenges. Never accept a code without its nonce.
type Challenge = { answer: string; expires: number };
type Store = { active: Map<string, Challenge>; issued: number[] };
const server = globalThis as typeof globalThis & { ricynCaptcha?: Store };
const store: Store = server.ricynCaptcha ??= { active: new Map(), issued: [] };

// Stroke paths avoid a dependency on installed fonts on the production server.
const glyphs: Record<string, string> = {
  "2": "M1 4 Q1 0 5 0 Q10 0 9 5 L1 14 H10",
  "3": "M1 1 H9 L4 6 Q10 6 9 11 Q8 16 1 13",
  "4": "M7 14 V0 L0 10 H10", "6": "M8 0 Q0 3 1 11 C2 16 10 15 9 10 Q9 5 1 8",
  "7": "M0 0 H10 L3 14", "9": "M2 14 Q10 11 9 3 C8 -2 0 -1 1 4 Q1 9 9 6",
  A: "M0 14 L5 0 L10 14 M2 9 H8", C: "M9 2 C-2 -7 -2 21 9 12",
  E: "M9 0 H1 V14 H9 M1 7 H7", F: "M9 0 H1 V14 M1 7 H7",
  H: "M1 0 V14 M9 0 V14 M1 7 H9", J: "M3 0 H9 V10 Q9 17 1 13",
  K: "M1 0 V14 M9 0 L1 8 M4 5 L10 14", M: "M0 14 V0 L5 8 L10 0 V14",
  N: "M1 14 V0 L9 14 V0", P: "M1 14 V0 H5 C11 0 11 8 5 8 H1",
  R: "M1 14 V0 H5 C11 0 11 8 5 8 H1 M5 8 L10 14",
  T: "M0 0 H10 M5 0 V14", U: "M1 0 V10 Q5 18 9 10 V0",
  W: "M0 0 L2 14 L5 6 L8 14 L10 0", X: "M0 0 L10 14 M0 14 L10 0",
  Y: "M0 0 L5 7 L10 0 M5 7 V14",
};
const alphabet = Object.keys(glyphs);

async function render(answer: string) {
  const letters = Array.from(answer, (char, i) =>
    `<path transform="translate(${9 + i * 27 + randomInt(-2, 3)} ${10 + randomInt(-2, 3)}) scale(1.65) rotate(${randomInt(-13, 14)} 5 7)" d="${glyphs[char]}"/>`);
  const lines = Array.from({ length: 4 }, () =>
    `<path d="M0 ${randomInt(44)} Q55 ${randomInt(44)} 114 ${randomInt(44)}"/>`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="228" height="88" viewBox="0 0 114 44">
    <rect width="114" height="44" fill="#f8eaf0"/>
    <g stroke="#47365f" fill="none" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${letters.join("")}</g>
    <g stroke="#aa527c" opacity=".45" fill="none">${lines.join("")}</g>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

export async function issueCaptcha(previous?: string) {
  const now = Date.now();
  if (postgres) {
    const minute = BigInt(Math.floor(now / 60000));
    const id = randomBytes(24).toString("hex");
    const answer = Array.from({ length: 4 }, () => alphabet[randomInt(alphabet.length)]).join("");
    const expires = BigInt(now + captchaLifetime * 1000);
    const admitted = await db.$transaction(async tx => {
      await tx.$executeRaw`DELETE FROM "CaptchaMinute" WHERE "minute" < ${minute - 1n}`;
      const rows = await tx.$queryRaw<{ count: number }[]>`
        INSERT INTO "CaptchaMinute" ("minute", "count") VALUES (${minute}, 1)
        ON CONFLICT ("minute") DO UPDATE SET "count" = "CaptchaMinute"."count" + 1
        WHERE "CaptchaMinute"."count" < 40 RETURNING "count"`;
      if (!rows.length) return false;
      await tx.$executeRaw`DELETE FROM "CaptchaChallenge" WHERE "expires" <= ${BigInt(now)} OR "id" = ${previous ?? ""}`;
      await tx.$executeRaw`INSERT INTO "CaptchaChallenge" ("id", "answer", "expires") VALUES (${id}, ${answer}, ${expires})`;
      return true;
    });
    return admitted ? { id, png: await render(answer) } : null;
  }
  // Reserve before rendering, including concurrent requests without cookies.
  while (store.issued.length && store.issued[0] <= now - 60_000) store.issued.shift();
  if (store.issued.length >= 40) return null;
  store.issued.push(now);
  for (const [key, challenge] of store.active) {
    if (key === previous || challenge.expires <= now) store.active.delete(key);
  }
  const id = randomBytes(24).toString("hex");
  const answer = Array.from({ length: 4 }, () => alphabet[randomInt(alphabet.length)]).join("");
  const png = await render(answer);
  store.active.set(id, { answer, expires: now + captchaLifetime * 1000 });
  return { id, png };
}

export async function consumeCaptcha(id: string | undefined, input: string) {
  if (!id) return "missing";
  if (postgres) {
    const [row] = await db.$queryRaw<{ answer: string; expires: bigint }[]>`
      DELETE FROM "CaptchaChallenge" WHERE "id" = ${id} RETURNING "answer", "expires"`;
    if (!row || row.expires <= BigInt(Date.now())) return "missing";
    return /^[a-zA-Z0-9]{4}$/.test(input) && row.answer === input.toUpperCase() ? "ok" : "wrong";
  }
  const challenge = store.active.get(id);
  store.active.delete(id);
  if (!challenge || challenge.expires <= Date.now()) return "missing";
  return /^[a-zA-Z0-9]{4}$/.test(input) && challenge.answer === input.toUpperCase() ? "ok" : "wrong";
}
