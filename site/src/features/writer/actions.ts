"use server";

import { persistAction, previewAction } from "@/app/admin/actions";

// Authentication in the admin actions redirects on expiry. Catch it on the
// server so the router never replaces a writer holding unsaved text.
const unavailable = "无法连接写作室。请检查连接或在新标签页重新登录，再回到这里重试。";

export async function savePost(payload: Record<string, string>) {
  if (payload.kind !== "post" || !["publish", "save"].includes(payload.intent))
    return { error: "文章操作无效。" };
  try {
    // Construct FormData here. Browser multipart encoding normalizes LF to
    // CRLF, which would otherwise change Markdown even on a metadata-only edit.
    const form = new FormData();
    for (const [key, value] of Object.entries(payload)) form.set(key, value);
    return await persistAction(form);
  } catch {
    return { error: unavailable };
  }
}

export async function previewPost(body: string) {
  try {
    return { content: await previewAction(body) };
  } catch {
    return { error: unavailable };
  }
}
