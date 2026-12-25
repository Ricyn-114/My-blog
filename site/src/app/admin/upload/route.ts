import sharp from "sharp";
import { db } from "@/server/db";
import { localOnly, signedIn } from "@/server/auth";

const limit = 8 * 1024 * 1024;
const invalid = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(request: Request) {
  await localOnly(true);
  if (!(await signedIn())) return invalid("请先登录。", 401);
  const size = Number(request.headers.get("content-length"));
  if (!size || size > limit + 16384) return invalid("请上传 8 MB 以内的图片。", 413);
  try {
    const file = (await request.formData()).get("file");
    if (!(file instanceof File) || !file.size || file.size > limit) return invalid("图片为空或超过 8 MB。");
    const image = sharp(await file.arrayBuffer(), { limitInputPixels: 25000000 });
    const meta = await image.metadata();
    if (!["jpeg", "png", "webp"].includes(meta.format ?? "")) return invalid("支持 JPG、PNG 和 WebP。");
    const bytes = await image.rotate().resize({ width: 2880, height: 2880, fit: "inside",
      withoutEnlargement: true }).webp({ quality: 90 }).toBuffer();
    const result = await db.asset.create({ data: { bytes: new Uint8Array(bytes) }, select: { id: true } });
    return Response.json(result);
  } catch {
    return invalid("未能保存图片，请检查格式、像素尺寸与本机存储。");
  }
}
