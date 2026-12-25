import { scrypt, randomBytes } from "node:crypto";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { promisify } from "node:util";
import { PrismaClient } from "@prisma/client";
import { databaseUrl } from "../src/server/location.mjs";

async function readPasswords() {
  if (!process.stdin.isTTY) {
    process.stdin.setEncoding("utf8");
    let input = "";
    for await (const chunk of process.stdin) {
      input += chunk;
      if (input.length > 260) return [];
    }
    return input.replace(/\r?\n$/, "").split(/\r?\n/);
  }

  // Readline masks terminal echo by entering raw mode. Discard its entire output,
  // including cursor redraws, and write only the prompts to stderr.
  const silent = new Writable({ write(_chunk, _encoding, done) { done(); } });
  const terminal = createInterface({
    input: process.stdin, output: silent, terminal: true, historySize: 0,
  });
  terminal.on("SIGINT", () => terminal.close());
  try {
    const values = [];
    process.stderr.write("新站长密码（至少 15 个字符，输入时不显示）：");
    for await (const line of terminal) {
      values.push(line);
      if (values.length === 2) break;
      process.stderr.write("\n再次输入密码：");
    }
    return values;
  } finally {
    terminal.close();
    process.stderr.write("\n");
  }
}

async function reset() {
  if (process.argv.length !== 2) {
    console.error("请勿传入参数。请交互输入密码，或从标准输入提供两行相同密码。");
    return false;
  }
  const lines = await readPasswords();
  if (lines.length !== 2 || lines[0] !== lines[1]) {
    console.error("请连续输入两次相同的密码。");
    return false;
  }
  const password = lines[0];
  if (Array.from(password.trim()).length < 15 || password.length > 128) {
    console.error("密码长度须为 15 至 128 个字符。");
    return false;
  }
  // Keep the existing author hash format and work factor in sync with server/auth.ts.
  const salt = randomBytes(16).toString("hex");
  const key = await promisify(scrypt)(password, salt, 64, {
    N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024,
  });
  const passwordHash = salt + ":" + key.toString("hex");
  const db = new PrismaClient({ datasourceUrl: process.env.DATABASE_URL || databaseUrl });
  try {
    await db.$transaction([
      db.author.upsert({
        where: { id: 1 },
        create: { id: 1, passwordHash },
        update: { passwordHash, failures: 0, retryAt: null },
      }),
      db.session.deleteMany(),
    ]);
  } finally {
    await db.$disconnect();
  }
  return true;
}

try {
  if (await reset()) console.log("站长密码已设置，所有旧会话已失效。");
  else process.exitCode = 1;
} catch {
  console.error("未能设置站长密码。请检查数据目录、迁移状态和写入权限。");
  process.exitCode = 1;
}
