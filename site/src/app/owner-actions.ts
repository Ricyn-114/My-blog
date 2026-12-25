"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { hosted, requireAuthor } from "@/server/auth";
import { db } from "@/server/db";
import { defaults, profileId } from "@/server/owner";

export async function visitorView(on: boolean) {
  await requireAuthor(true);
  const jar = await cookies();
  if (on) jar.set("ricyn-preview","1",{httpOnly:true,sameSite:"strict",secure:hosted(),path:"/",maxAge:3600});
  else jar.delete("ricyn-preview");
  revalidatePath("/", "layout");
}

export async function saveProfile(form: FormData) {
  await requireAuthor(true);
  const revision = Number(form.get("revision"));
  const limits = { name:20, bio:60, intro:3000, site:2000, avatar:36, background:36 };
  const data = { ...defaults };
  for (const k of Object.keys(defaults) as (keyof typeof defaults)[]) {
    const field = form.get(k);
    if (typeof field !== "string" || field.length > limits[k]) return "资料不完整或过长，请检查后重试。";
    data[k] = field.trim();
  }
  if (!data.name) return "请填写昵称。";
  const ids = [...new Set([data.avatar,data.background].filter(Boolean))];
  if (ids.some(id => !/^[a-z0-9]{20,36}$/.test(id))) return "图片编号无效。";
  const live = JSON.stringify(data);
  try {
    const error = await db.$transaction(async tx=>{
      const old = await tx.entry.findUnique({where:{id:profileId}});
      if ((old?.revision ?? 0) !== revision) return "资料已在其他窗口更新，请刷新后再修改。";
      if (ids.length && await tx.asset.count({where:{id:{in:ids}}}) !== ids.length) return "图片已失效，请重新选择。";
      const assets = ids.map(id=>({id}));
      if (old) await tx.entry.update({where:{id:profileId,revision},data:{live,draft:live,revision:{increment:1},assets:{set:assets}}});
      else await tx.entry.create({data:{id:profileId,kind:"profile",draft:live,live,assets:{connect:assets}}});
      return "";
    });
    if (error) return error;
  } catch { return "保存失败，请保留修改后重试。"; }
  revalidatePath("/", "layout");
  return "";
}

export async function listDrafts() {
  await requireAuthor(true);
  const rows = await db.entry.findMany({where:{kind:"post"},orderBy:{updatedAt:"desc"},
    select:{id:true,draft:true,live:true,updatedAt:true,firstPosted:true}});
  return rows.filter(r=>r.draft!==r.live).map(r=>({
    id:r.id,title:String(JSON.parse(r.draft).title || "未命名文章"),
    state:r.live?"有未发布修改":r.firstPosted?"已撤下":"草稿",
    date:r.updatedAt.toLocaleDateString("zh-CN",{timeZone:"Asia/Shanghai"})
  }));
}
