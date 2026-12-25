import { db } from "@/server/db";
import { signedIn, localOnly } from "@/server/auth";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const author = await signedIn();
  if (author) await localOnly();
  const asset = await db.asset.findFirst({
    where: { id, ...(!author && { entries: { some: { live: { not: null } } } }) },
    select: { bytes: true },
  });
  if (!asset) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(new Uint8Array(asset.bytes), { headers: {
    "Content-Type": "image/webp", "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "same-origin",
  } });
}
