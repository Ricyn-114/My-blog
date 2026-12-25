import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "./db";
import { articleImages } from "@/features/reader/parse";
import { blank, statuses, type DocumentFields, type Kind } from "@/features/studio/document";

export class InputError extends Error {}
const reserved = new Set(["building-ricyn", "orca-mobile", "ricyn", "new", "admin"]);
const limits = { title: 120, slug: 80, body: 150000, summary: 500, order: 6, category: 40, tags: 160,
  website: 1000, source: 1000, status: 20, banner: 80, cover: 80 };

function readForm(form: FormData, previous?: string) {
  const doc: DocumentFields = { ...blank, ...(previous ? JSON.parse(previous) : {}) };
  for (const k of Object.keys(doc) as (keyof DocumentFields)[]) {
    const field = form.get(k);
    if (typeof field !== "string") continue;
    if (field.length > limits[k]) throw new InputError("内容太长，请缩短后保存。");
    doc[k] = k === "body" ? field : field.trim();
  }
  for (const id of [doc.cover, doc.banner]) {
    if (id && !/^[a-z0-9]{20,36}$/.test(id)) throw new InputError("图片编号无效。");
  }
  return doc;
}

function validate(doc: DocumentFields, kind: Kind) {
  if (!doc.title || !doc.body.trim()) throw new InputError("发布前请填写标题和正文。");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(doc.slug) || reserved.has(doc.slug))
    throw new InputError("链接请使用小写英文字母、数字和中划线，避开示例地址。");
  if (kind === "work") {
    if (!doc.summary || !statuses.includes(doc.status)) throw new InputError("请补全作品简介和进度。");
    if (!/^\d{1,6}$/.test(doc.order)) throw new InputError("排序请填 0 至 999999。");
    for (const url of [doc.website, doc.source]) {
      if (url && (!URL.canParse(url) || !["https:", "http:"].includes(new URL(url).protocol)))
        throw new InputError("作品链接请使用完整的 HTTPS 或 HTTP 网址。");
    }
  }
}

export async function persist(form: FormData) {
  const id = String(form.get("id") || "");
  const kind: Kind = form.get("kind") === "work" ? "work" : "post";
  const intent = String(form.get("intent"));
  if (!["save", "publish", "withdraw"].includes(intent)) throw new InputError("未知操作。");
  const clientId = !id && String(form.get("clientId") ?? "");
  if (clientId && !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(clientId))
    throw new InputError("稿件编号无效，请保留文字后重新打开。");
  return db.$transaction(async tx => {
    const old = id ? await tx.entry.findUnique({ where: { id } }) : null;
    if (id && (!old || old.kind !== kind || old.revision !== Number(form.get("revision"))))
      throw new InputError("其他窗口已修改此内容，请保留当前文字，刷新后重试。");
    if (intent === "withdraw" && !old?.live) throw new InputError("当前内容尚未发布。");
    const doc = readForm(form, old?.draft);
    if (!doc.slug) doc.slug = old?.slug || kind + "-" + (clientId || randomUUID()).slice(0, 12);
    const publish = intent === "publish";
    const draft = JSON.stringify(doc);
    if (clientId) {
      const prior = await tx.entry.findUnique({ where: { id: clientId } });
      if (prior) {
        if (prior.kind !== kind || prior.revision !== 1 || prior.draft !== draft || !!prior.live !== publish)
          throw new InputError("先前的提交已经保存，请到草稿箱或写作室核对后再继续。");
        return { id: prior.id, revision: prior.revision, slug: doc.slug, live: prior.live ? prior.slug : null };
      }
    }
    if (publish) {
      validate(doc, kind);
      const taken = await tx.permalink.findUnique({ where: { kind_slug: { kind, slug: doc.slug } } });
      if (taken && taken.entryId !== old?.id) throw new InputError("该链接已使用或被历史版本保留。");
    }
    const data = publish ? { draft, live: draft, firstPosted: old?.firstPosted ?? new Date(), slug: doc.slug }
      : intent === "withdraw" ? { draft, live: null } : { draft };
    const entry = old
      ? await tx.entry.update({ where: { id, revision: old.revision }, data: { ...data, revision: { increment: 1 } } })
      : await tx.entry.create({ data: { id: clientId || undefined, kind, ...data } });
    if (publish) {
      await tx.permalink.upsert({ where: { kind_slug: { kind, slug: doc.slug } },
        create: { kind, slug: doc.slug, entryId: entry.id }, update: {} });
    }
    if (intent !== "save") {
      const ids = publish ? [...new Set([doc.cover, doc.banner, ...articleImages(doc.body)].filter(Boolean))] : [];
      if (ids.length && await tx.asset.count({ where: { id: { in: ids } } }) !== ids.length)
        throw new InputError("有图片已失效，请重新上传。");
      await tx.entry.update({ where: { id: entry.id }, data: { assets: { set: ids.map(id => ({ id })) } } });
    }
    return { id: entry.id, revision: entry.revision, slug: doc.slug, live: entry.live ? entry.slug : null };
  });
}
