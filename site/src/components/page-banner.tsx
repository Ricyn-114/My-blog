import type { ReactNode, CSSProperties } from "react";
import { GlassEdge } from "./scenery";
import { ArticleTitle } from "./article-transition";
import styles from "./page-banner.module.css";

type PageBannerProps = {
  title: string;
  slug?: string;
  imageId?: string;
  children?: ReactNode;
};

export function PageBanner({ title, slug, imageId, children }: PageBannerProps) {
  const background = imageId ? { "--picture": `url(/media/${imageId}) center / cover` } as CSSProperties : undefined;
  return <div className={`page-banner ${styles.banner}`} style={background}>
    <div className={styles.heading}>
      {slug ? <ArticleTitle slug={slug}>{title}</ArticleTitle> : <h1>{title}</h1>}
      {children != null && children !== false && children !== "" &&
        <div className={styles.details}>{children}</div>}
    </div>
    <GlassEdge />
  </div>;
}
