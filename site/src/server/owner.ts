import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { signedIn } from "./auth";
import { db } from "./db";

// A singleton published entry reuses the same transactional image permissions
// as articles, with no migration or changes to the author's existing posts.
export const profileId = "site-profile";
export const defaults = {
  name: "ricyn", bio: "", avatar: "", background: "",
  intro: "计算机专业在读。\n\n平时喜欢听歌，也爱玩游戏。\n音游、肉鸽、FPS 都玩。\n\n最近在摸索 AI 的各种用法，边学边做点自己想玩的小作品。",
  site: "想给自己留个地方，把新学到的东西记下来，方便以后翻翻。\n碰到有意思的事，也想顺手分享给你。"
};
export type ProfileData = typeof defaults & { revision: number };
export const getProfile = cache(async (): Promise<ProfileData> => {
  const row = await db.entry.findUnique({ where: { id: profileId }, select: { revision: true, live: true } });
  return { ...defaults, ...(row?.live ? JSON.parse(row.live) : {}), revision: row?.revision ?? 0 };
});

export const viewMode = cache(async () => {
  if (!await signedIn()) return "visitor" as const;
  return (await cookies()).get("ricyn-preview")?.value === "1" ? "preview" as const : "owner" as const;
});

export const editablePosts = cache(async () => {
  const result = new Map<string, { id: string; changed: boolean }>();
  if (await viewMode() !== "owner") return result;
  const rows = await db.entry.findMany({ where: { kind: "post", live: { not: null } },
    select: { slug:true, id:true, live:true, draft:true } });
  for (const row of rows) if (row.slug) result.set(row.slug,{ id:row.id,changed:row.live !== row.draft });
  return result;
});
