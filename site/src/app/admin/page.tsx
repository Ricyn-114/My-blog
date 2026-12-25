import { db } from "@/server/db";
import { signedIn, localOnly } from "@/server/auth";
import { blank, publicPath, type DocumentFields } from "@/features/studio/document";
import { toggleExamples } from "./actions";
import { Login } from "./login";
import { Library, type Manuscript } from "./library";
import { getProfile } from "@/server/owner";

export default async function Studio() {
  await localOnly();
  const owner = await db.author.findUnique({ where: { id: 1 }, select: { examples: true } });
  if (!owner || !(await signedIn())) return <Login setup={!owner} avatar={(await getProfile()).avatar} />;
  const entries = await db.entry.findMany({ where: { kind: { in: ["post", "work"] } }, orderBy: { updatedAt: "desc" } });
  const rows: Manuscript[] = entries.map(e => {
    const draft: DocumentFields = { ...blank, ...JSON.parse(e.draft) };
    const kind = e.kind === "work" ? "work" : "post";
    return {
      id: e.id, kind, title: draft.title || (kind === "work" ? "未命名作品" : "未命名文章"),
      category: kind === "work" ? draft.status : draft.category, tags: draft.tags,
      status: e.live ? (e.draft === e.live ? "published" : "changed") : e.firstPosted ? "withdrawn" : "draft",
      url: e.live && e.slug ? publicPath(kind, e.slug) : null, date: e.updatedAt.toISOString(),
    };
  });
  return <div className="studio-desk">
    <Library entries={rows} />
    <form action={toggleExamples} className="studio-samples">
      <p>本地示例{owner.examples ? "正在前台显示" : "已隐藏"}，与上面的创作分开保存。</p>
      <button>{owner.examples ? "隐藏示例" : "显示示例"}</button>
    </form>
  </div>;
}
