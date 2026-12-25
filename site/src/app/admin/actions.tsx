"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { enter, leave, localOnly, requireAuthor } from "@/server/auth";
import { db } from "@/server/db";
import { persist, InputError } from "@/server/publish";
import { renderPost } from "@/features/reader/markdown";

export async function signIn(previous: string, form: FormData) {
  await localOnly(true);
  const setup = form.get("mode") === "setup";
  const password = String(form.get("password") ?? "");
  if (setup && password !== form.get("repeat")) return "两次输入的密码不一致。";
  const error = await enter(password, setup, String(form.get("captcha") ?? ""));
  if (error) return error;
  redirect("/");
}

export async function signOut() {
  await localOnly(true);
  await leave();
  redirect("/admin");
}

export async function toggleExamples() {
  await requireAuthor(true);
  const owner = await db.author.findUniqueOrThrow({ where: { id: 1 } });
  await db.author.update({ where: { id: 1 }, data: { examples: !owner.examples } });
  revalidatePath("/", "layout");
}

export async function persistAction(form: FormData) {
  await requireAuthor(true);
  try {
    const result = await persist(form);
    revalidatePath("/admin");
    if (form.get("intent") !== "save") {
      revalidatePath("/");
      for (const path of ["/posts", "/works"]) revalidatePath(path, "layout");
    }
    return result;
  } catch (e) {
    if (e instanceof InputError) return { error: e.message };
    return { error: "本次保存失败。请保留当前文字，检查数据目录或稍后重试。" };
  }
}

export async function previewAction(body: string) {
  await requireAuthor(true);
  if (typeof body !== "string" || body.length > 150000) return <p>内容过长，无法预览。</p>;
  return <div className="prose">{renderPost(body).content}</div>;
}
