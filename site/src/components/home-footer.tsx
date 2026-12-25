import type { PreviewPost } from "@/preview/content";
import styles from "./home-footer.module.css";

const launch = Date.parse("2026-12-24T00:00:00+08:00");

export function HomeFooter({ posts }: { posts: PreviewPost[] }) {
  const now = new Date();
  const day = Math.floor((now.getTime() - launch) / 86_400_000) + 1;
  const words = posts.reduce((sum, post) => sum + post.words, 0);

  return <footer className={styles.footer}>
    <svg className={styles.wave} aria-hidden="true" viewBox="0 0 1440 170" preserveAspectRatio="none">
      <path d="M-240 20 C140 6 220 115 680 42 S1280 65 1680 34 V180 H-240Z" opacity=".10" />
      <path d="M-240 68 C340 -93 780 144 1280 40 C1440 7 1540 8 1680 48 V180 H-240Z" opacity=".13" />
    </svg>
    <div className={styles.row}>
      © {now.getFullYear()} <span>ricyn</span>
    </div>
    <p className={styles.stats}>建站第 {day} 天 · {posts.length} 篇文章 · {words.toLocaleString("zh-CN")} 字</p>
  </footer>;
}
