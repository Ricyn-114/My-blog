import { hosted, localOnly, signedIn } from "@/server/auth";
import { db } from "@/server/db";
import { Login } from "./login";
import { StudioShell } from "./shell";
import "./studio.css";

export const metadata = { title: "写作室" };

export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  await localOnly();
  if (await signedIn()) return <StudioShell signedIn>{children}</StudioShell>;
  if (hosted() && !(await db.author.findUnique({ where: { id: 1 }, select: { id: true } }))) {
    return <Login setup={false} unavailable />;
  }
  return children;
}
