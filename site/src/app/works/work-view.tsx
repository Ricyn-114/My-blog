import { ArrowLeft, ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { PageBanner } from "@/components/page-banner";
import { WithProfile } from "@/components/profile";
import type { Work } from "./work";
import { renderPost } from "@/features/reader/markdown";
import type { DocumentFields } from "@/features/studio/document";
import styles from "./works.module.css";

function Preview({ preview }: Pick<Work, "preview">) {
  if (!preview) return null;
  return <div className={styles.print}>
    <Image src={preview.src} alt={preview.alt} width={900} height={563} unoptimized />
  </div>;
}

export function WorkList({ items }: { items: readonly Work[] }) {
  if (!items.length) return <div className={styles.empty}>
    <p>暂无作品</p>
    <Link className={styles.link} href="/"><ArrowLeft size={19} aria-hidden />返回首页</Link>
  </div>;

  return <ul className={styles.list}>
    {items.map(work => <li key={work.slug}>
      <Link href={`/works/${work.slug}`} className={styles.row}>
        <Preview preview={work.preview} />
        <div className={styles.copy}>
          <span className={styles.status}>{work.status}</span>
          <h2>{work.title}</h2>
          <p>{work.summary}</p>
          <span className={styles.link}>查看作品<ArrowRight size={19} aria-hidden /></span>
        </div>
      </Link>
    </li>)}
  </ul>;
}

export function WorkDetail({ work, doc }: { work: Work; doc?: DocumentFields }) {
  return <article>
    <PageBanner title={work.title} imageId={doc?.banner}>{work.status}</PageBanner>
    <WithProfile>
      <div className={styles.detail}>
        <div className={styles.row}>
          <Preview preview={work.preview} />
          <div className={styles.copy}>
            <p className={styles.lead}>{work.summary}</p>
            {work.paragraphs.map((text, index) => <p key={index}>{text}</p>)}
            {doc?.status === "已上线" && doc.website && <a className={styles.link} href={doc.website}>在线访问 ↗</a>}
            {doc?.source && <a className={styles.link} href={doc.source}>查看源码 ↗</a>}
          </div>
        </div>
        {doc && <div className="prose">{renderPost(doc.body).content}</div>}
        <Link className={styles.link} href="/works"><ArrowLeft size={19} aria-hidden />返回作品列表</Link>
      </div>
    </WithProfile>
  </article>;
}
