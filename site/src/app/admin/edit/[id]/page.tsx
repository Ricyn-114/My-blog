import { notFound } from "next/navigation";
import { requireAuthor } from "@/server/auth";
import { db } from "@/server/db";
import { Editor } from "@/features/studio/editor";
import { blank } from "@/features/studio/document";
import "@/features/reader/copy-code";

export default async function Edit({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ kind?: string }>;
}) {
  await requireAuthor();
  const { id } = await params;
  if (id === "new") {
    const kind = (await searchParams).kind === "work" ? "work" : "post";
    return <Editor key={kind} kind={kind} initial={blank} id="" revision={0} live={null} />;
  }
  const row = await db.entry.findUnique({ where: { id } });
  if (!row || !["post", "work"].includes(row.kind)) notFound();
  return <Editor key={row.id} kind={row.kind === "post" ? "post" : "work"} initial={{ ...blank, ...JSON.parse(row.draft) }}
    id={row.id} revision={row.revision} live={row.live ? row.slug : null}
    initialNotice={row.live === row.draft ? "已发布" : "草稿已保存"} />;
}
