import { cookies } from "next/headers";
import { hosted, localOnly } from "@/server/auth";
import { captchaCookie, captchaLifetime, issueCaptcha } from "@/server/captcha";

const headers = {
  "Cache-Control": "private, no-store",
  "Cross-Origin-Resource-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff",
};

export async function GET(request: Request) {
  await localOnly();
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    return new Response(null, { status: 403, headers });
  }
  const jar = await cookies();
  const challenge = await issueCaptcha(jar.get(captchaCookie)?.value);
  if (!challenge) {
    return new Response(null, { status: 429, headers: { ...headers, "Retry-After": "60" } });
  }
  jar.set(captchaCookie, challenge.id, {
    httpOnly: true, sameSite: "strict", secure: hosted(), path: "/admin", maxAge: captchaLifetime,
  });
  return new Response(new Uint8Array(challenge.png), { headers: { ...headers, "Content-Type": "image/png" } });
}
