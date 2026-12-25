// 只生成本机预览资源，绝不把原图目录挂到静态服务。
import { mkdir, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const target = path.resolve("public/local-preview");
await mkdir(target, { recursive: true });
for (const [source, name, sizes] of [
  ["头像.jpg", "avatar", [320]],
  ["Kanade-4K.jpg", "sky", [1440, 2160, 2880]],
  ["d21319c0-0283-402d-b1b0-3ca85a6ae15a.png", "sea", [1213]],
  ["屏幕截图 2026-12-22 002213.png", "window", [960]],
  ["ATRI-4K.png", "garden", [960]],
]) {
  const from = path.resolve("..", "素材", source);
  const original = await stat(from).catch(error => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  if (!original) continue;
  for (const width of sizes) {
    const to = path.join(target, name + "-" + width + ".webp");
    const cached = await stat(to).catch(() => null);
    if (cached && cached.mtimeMs >= original.mtimeMs) continue;
    await sharp(from).resize({width, withoutEnlargement:true}).webp({quality: 91}).toFile(to);
  }
}
