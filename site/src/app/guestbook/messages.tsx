import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { recentMessages, type Message } from "@/server/guestbook";
import { moderate } from "./actions";
import { Letter } from "./letter";
import styles from "./guestbook.module.css";

export function MessageList({ rows, owner = false }: { rows: Message[]; owner?: boolean }) {
  if (!rows.length) return null;
  return <ol className={styles.messages} aria-label="访客留言">
    {rows.map(({id, nickname, body, created, hidden}) => {
      const date = new Date(created);
      return <li key={id} className={styles.message}>
        <span aria-hidden>{Array.from(nickname)[0]}</span>
        <div>
          <div className={styles.byline}>
            <strong>{nickname}</strong>
            <time dateTime={date.toISOString()}>{date.toLocaleString("zh-CN", {
              timeZone:"Asia/Shanghai", dateStyle:"medium", timeStyle:"short",
            })}</time>
            {owner && <form action={moderate.bind(null, id, !hidden)}>
              <button>{hidden ? "已隐藏 · 恢复" : "隐藏留言"}</button>
            </form>}
          </div>
          <p>{body}</p>
        </div>
      </li>;
    })}
  </ol>;
}

export async function HomeGuestbook() {
  const rows = await recentMessages();
  return <section id="guestbook" aria-labelledby="guestbook-title" className={styles.preview}>
    <div className="section-title"><h2 id="guestbook-title">留言板</h2></div>
    <div className={styles.board}>
      <Letter compact />
      <MessageList rows={rows} />
      <Link className={styles.all} href="/guestbook">查看全部留言<ArrowRight size={16} aria-hidden /></Link>
    </div>
  </section>;
}
