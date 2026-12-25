import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { requireAuthor } from "@/server/auth";
import { blank } from "@/features/studio/document";
import { Writer } from "@/features/writer/writer";
import "@/features/writer/writer.css";
// Register the preview's client component in this route, including on a
// direct first visit where the reader bundle has never been loaded.
import "@/features/reader/copy-code";

export const metadata = { title: "写文章" };

export default async function Write({ params }: { params: Promise<{ id: string }> }) {
  await requireAuthor();
  const { id } = await params;
  if (id === "new") return <Writer key="new" initial={blank} id="" revision={0} published={false} />;
  const row = await db.entry.findUnique({ where: { id } });
  if (!row || row.kind !== "post") notFound();
  return <Writer key={id} initial={{ ...blank, ...JSON.parse(row.draft) }} id={id}
    revision={row.revision} published={row.live === row.draft} />;
}
