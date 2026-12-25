import "server-only";
import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { dataDir } from "./location.mjs";
import { Prisma } from "@prisma/client";
import { db, postgres } from "./db";

// Keep guest submissions outside the author's drafts and the Prisma-managed schema.
function withBook<T>(operation: (book: DatabaseSync) => T): T {
  const book = new DatabaseSync(path.join(dataDir, "guestbook.db"), { timeout: 1000 });
  try {
    book.exec(`CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY, nickname TEXT NOT NULL, body TEXT NOT NULL,
      created INTEGER NOT NULL, hidden INTEGER NOT NULL DEFAULT 0
    )`);
    return operation(book);
  } finally {
    book.close();
  }
}

export type Message = { id: number; nickname: string; body: string; created: number; hidden: number };
export const pageSize = 20;
type PostgresMessage = Omit<Message, "created"> & { created: bigint };
const asMessage = (row: PostgresMessage): Message => ({ ...row, created: Number(row.created) });

// The front page always shows the visitor view, including for the signed-in author.
export async function recentMessages() {
  if (postgres) {
    const rows = await db.$queryRaw<PostgresMessage[]>`
      SELECT id, nickname, body, created, hidden FROM "GuestMessage"
      WHERE hidden = 0 ORDER BY id DESC LIMIT 3`;
    return rows.map(asMessage);
  }
  return withBook(book => book.prepare(`
    SELECT id, nickname, body, created, hidden FROM messages
    WHERE hidden = 0 ORDER BY id DESC LIMIT 3
  `).all() as Message[]);
}

export async function messages(owner: boolean, requested: number, oldest: boolean) {
  if (postgres) {
    const filter = owner ? Prisma.empty : Prisma.sql`WHERE hidden = 0`;
    const order = oldest ? Prisma.sql`ASC` : Prisma.sql`DESC`;
    const [{ total: count }] = await db.$queryRaw<{ total: bigint }[]>`
      SELECT COUNT(*) AS total FROM "GuestMessage" ${filter}`;
    const total = Number(count);
    const page = Math.min(requested, Math.max(1, Math.ceil(total / pageSize)));
    const rows = await db.$queryRaw<PostgresMessage[]>`
      SELECT id, nickname, body, created, hidden FROM "GuestMessage"
      ${filter} ORDER BY id ${order} LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`;
    return { rows: rows.map(asMessage), total, page };
  }
  return withBook(book => {
    const where = owner ? "" : "WHERE hidden = 0";
    const { total } = book.prepare(`SELECT COUNT(*) AS total FROM messages ${where}`).get() as { total: number };
    const page = Math.min(requested, Math.max(1, Math.ceil(total / pageSize)));
    const rows = book.prepare(`
      SELECT id, nickname, body, created, hidden FROM messages
      ${where} ORDER BY id ${oldest ? "ASC" : "DESC"} LIMIT ? OFFSET ?
    `).all(pageSize, (page - 1) * pageSize) as Message[];
    return { rows, total, page };
  });
}

export async function addMessage(nickname: string, body: string) {
  const now = Date.now();
  if (postgres) {
    return db.$transaction(async tx => {
      // Serialize submissions with the same nickname and body before checking duplicates.
      const lockKey = JSON.stringify([nickname, body]);
      await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${lockKey}, 0::bigint))`;
      return tx.$executeRaw`
        INSERT INTO "GuestMessage" (nickname, body, created)
        SELECT ${nickname}, ${body}, ${BigInt(now)} WHERE NOT EXISTS (
          SELECT 1 FROM "GuestMessage" WHERE nickname = ${nickname}
            AND body = ${body} AND created > ${BigInt(now - 60000)}
        )`;
    });
  }
  return withBook(book => book.prepare(`
    INSERT INTO messages (nickname, body, created)
    SELECT ?, ?, ? WHERE NOT EXISTS (
      SELECT 1 FROM messages WHERE nickname = ? AND body = ? AND created > ?
    )
  `).run(nickname, body, now, nickname, body, now - 60000).changes);
}

export async function setHidden(id: number, hidden: boolean) {
  if (postgres) {
    await db.$executeRaw`UPDATE "GuestMessage" SET hidden = ${Number(hidden)} WHERE id = ${id}`;
    return;
  }
  withBook(book => book.prepare("UPDATE messages SET hidden = ? WHERE id = ?").run(Number(hidden), id));
}
