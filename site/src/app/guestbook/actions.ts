"use server";

import { revalidatePath } from "next/cache";
import { localOnly, requireAuthor } from "@/server/auth";
import { addMessage, setHidden } from "@/server/guestbook";

export async function leaveMessage(form: FormData) {
  await localOnly(true);
  const nickname = form.get("nickname");
  const body = form.get("body");
  if (typeof nickname !== "string" || !nickname.trim() || nickname.length > 24 || /[\r\n]/.test(nickname))
    return "请填写昵称，最多 24 个字符。";
  if (typeof body !== "string" || !body.trim() || body.length > 500)
    return "请写下留言，最多 500 个字符。";
  try {
    if (!await addMessage(nickname.trim(), body.trim())) return "这条留言刚刚已经发过了。";
  } catch {
    return "暂时没能保存，请稍后再试。";
  }
  revalidatePath("/guestbook");
  revalidatePath("/");
  return null;
}

export async function moderate(id: number, hidden: boolean) {
  await requireAuthor(true);
  if (!Number.isSafeInteger(id) || typeof hidden !== "boolean") return;
  await setHidden(id, hidden);
  revalidatePath("/guestbook");
  revalidatePath("/");
}
