import type { Metadata } from "next";
import { Header } from "@/components/header";
import { OwnerTools, ReturnToOwner } from "@/components/owner-tools";
import { getProfile, viewMode } from "@/server/owner";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "ricyn", template: "%s · ricyn" },
  robots: { index: false, follow: false },
};

// Set the initial palette before first paint, even with storage disabled.
const initialTheme = `let theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
try { theme = localStorage.getItem('ricyn:theme') || theme } catch {}
document.documentElement.dataset.theme = theme;`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const mode = await viewMode();
  return <html lang="zh-CN" suppressHydrationWarning data-scroll-behavior="smooth">
    <head><script dangerouslySetInnerHTML={{ __html: initialTheme }} /></head>
    <body>
      <a className="skip" href="#main">跳到内容</a>
      <Header tools={mode === "owner" ? <OwnerTools data={await getProfile()} /> : null}
        preview={mode === "preview" ? <ReturnToOwner/> : null} />
      <main id="main">{children}</main>
    </body>
  </html>;
}
