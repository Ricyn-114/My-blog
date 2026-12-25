import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { PageBanner } from "@/components/page-banner";
import styles from "./not-found.module.css";

export const metadata = { title: "404 · 页面未找到" };

export default function NotFound() {
  return <>
    <PageBanner title="404" />
    <div className={styles.missing}>
      <svg width="112" height="76" viewBox="0 0 112 76" fill="none" stroke="currentColor"
        strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M19 45h72L79 57H33zM55 45V7L31 39h24m6-25 20 25H61z" />
        <path d="M55 7h14l-4 4 4 4H55" fill="var(--petal)" stroke="none" />
        <path d="M4 58q6-4 13 0t13 0 13 0 13 0 13 0 13 0 13 0 13 0M30 67q6-4 13 0t13 0 13 0 13 0" />
      </svg>
      <p>找不到这个页面了。</p>
      <Link href="/"><ArrowLeft size={19} aria-hidden />回到首页</Link>
    </div>
  </>;
}
