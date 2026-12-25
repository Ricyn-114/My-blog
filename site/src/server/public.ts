import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { db } from "./db";
import { posts as examples, type PreviewPost } from "@/preview/content";
import { type DocumentFields, type Kind, mediaPath, postTags, publicPath, wordCount } from "@/features/studio/document";
import { ricyn, type Work } from "@/app/works/work";

export const showExamples = cache(async () => {
  const author = await db.author.findUnique({ where: { id: 1 }, select: { examples: true } });
  return author?.examples ?? true;
});

type Live = { slug: string; published: Date; doc: DocumentFields };
async function list(kind: Kind): Promise<Live[]> {
  const rows = await db.entry.findMany({
    where: { kind, live: { not: null } }, orderBy: { firstPosted: "desc" },
    select: { live: true, firstPosted: true, slug: true },
  });
  return rows.map(row => ({ slug: row.slug!, published: row.firstPosted!, doc: JSON.parse(row.live!) }));
}

const getLive = cache(async (kind: Kind, slug: string): Promise<Live | null> => {
  const link = await db.permalink.findUnique({
    where: { kind_slug: { kind, slug } },
    select: { entry: { select: { live: true, firstPosted: true, slug: true } } },
  });
  const entry = link?.entry;
  if (!entry?.live || !entry.slug || !entry.firstPosted) return null;
  if (slug !== entry.slug) redirect(publicPath(kind, entry.slug));
  return { doc: JSON.parse(entry.live), slug, published: entry.firstPosted };
});

function postInfo({ slug, doc, published }: Live): PreviewPost {
  const date = published.toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" });
  const plain = doc.body.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[`#*>_~]/g, "").replace(/\s+/g, " ").trim();
  return { slug, title: doc.title, words: wordCount(doc.body), date, category: doc.category, tags: postTags(doc.tags),
    cover: doc.cover ? mediaPath(doc.cover) : undefined, summary: doc.summary,
    excerpt: plain.length > 95 ? plain.slice(0, 95) + "…" : plain };
}

export const getPosts = cache(async (): Promise<PreviewPost[]> => {
  const posts = (await list("post")).map(postInfo);
  if (await showExamples()) posts.push(...examples);
  return posts.sort((a,b) => b.date.localeCompare(a.date));
});

export const getPost = cache(async (slug: string) => {
  const live = await getLive("post", slug);
  if (live) return { post: postInfo(live), doc: live.doc };
  const post = (await showExamples()) && examples.find(item => item.slug === slug);
  if (!post) notFound();
  return { post, doc: null };
});

function workInfo({ slug, doc }: Live): Work {
  return {
    slug, title: doc.title, summary: doc.summary, status: doc.status, paragraphs: [],
    preview: doc.cover ? { src: mediaPath(doc.cover), alt: doc.title } : undefined,
  };
}

export async function getWorks() {
  const items = (await list("work")).sort((a,b) => Number(a.doc.order) - Number(b.doc.order)).map(workInfo);
  if (await showExamples()) items.push(ricyn);
  return items;
}

export const getWork = cache(async (slug: string) => {
  const row = await getLive("work", slug);
  if (!row) notFound();
  return { work: workInfo(row), doc: row.doc };
});
