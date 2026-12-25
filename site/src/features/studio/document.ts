export type Kind = "post" | "work";
export const statuses = ["开发中", "已上线", "已完成", "已暂停"];
export const blank = {
  title: "", slug: "", summary: "", category: "", tags: "", body: "", cover: "", banner: "",
  status: "开发中", website: "", source: "", order: "0",
};
export type DocumentFields = typeof blank;
export const section = (kind: Kind) => kind === "post" ? "posts" : "works";
export const publicPath = (kind: Kind, slug: string) => "/" + section(kind) + "/" + slug;
export const mediaPath = (id: string) => "/media/" + id;
export const readingMinutes = (words: number) => Math.max(1, Math.ceil(words / 300));
export function postTags(value = "") {
  return [...new Set(value.split(/[,，、]/u).map(tag => tag.trim()).filter(Boolean))];
}
export function wordCount(body: string) {
  return body.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{L}\p{N}]+/gu)?.length ?? 0;
}
