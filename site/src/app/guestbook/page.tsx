import Link from "next/link";
import { PageBanner } from "@/components/page-banner";
import { WithProfile } from "@/components/profile";
import { viewMode } from "@/server/owner";
import { messages, pageSize } from "@/server/guestbook";
import { MessageList } from "./messages";
import { Letter } from "./letter";
import styles from "./guestbook.module.css";

export const metadata = { title: "留言板" };
export const dynamic = "force-dynamic";

type Params = { page?: string; order?: string };

export default async function Guestbook({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const raw = Number(params.page);
  const oldest = params.order === "oldest";
  const owner = await viewMode() === "owner";
  const { rows, total, page } = await messages(owner, Number.isSafeInteger(raw) && raw > 0 ? raw : 1, oldest);
  const pageUrl = (n: number) => {
    const query = new URLSearchParams();
    if (oldest) query.set("order", "oldest");
    if (n > 1) query.set("page", String(n));
    return "/guestbook" + (query.size ? "?" + query : "") + "#messages";
  };
  return <>
    <PageBanner title="留言板" />
    <WithProfile>
      <div className={styles.board}>
        <Letter />
        <div className={styles.toolbar} id="messages">
          <h2>全部留言 <span>{total}</span></h2>
          <nav aria-label="留言排序">
            <Link href="/guestbook" scroll={false} aria-current={!oldest}>最新</Link>
            <Link href="/guestbook?order=oldest" scroll={false} aria-current={oldest}>最早</Link>
          </nav>
        </div>
        {rows.length ? <MessageList rows={rows} owner={owner} /> : <p className={styles.empty}>暂无留言</p>}
        {total > pageSize && <nav className={styles.pages} aria-label="留言翻页">
          {page > 1 && <Link href={pageUrl(page - 1)}>上一页</Link>}
          <span>{page} / {Math.ceil(total / pageSize)}</span>
          {page * pageSize < total && <Link href={pageUrl(page + 1)}>下一页</Link>}
        </nav>}
      </div>
    </WithProfile>
  </>;
}
