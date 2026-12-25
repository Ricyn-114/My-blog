import { ArticleLink, StoryTitle } from "./article-transition";
import { StoryCover } from "./story-cover";
import { CalendarDays, Clock3, Feather, Flag, Tag } from "lucide-react";
import { readingMinutes } from "@/features/studio/document";
import type { PreviewPost } from "@/preview/content";
import { EditPost } from "./edit-post";

function Byline({ post, archive }: { post: PreviewPost; archive: boolean }) {
  if (archive) return <div className="meta flex items-center">
    <time dateTime={post.date}>{post.date.slice(5).replaceAll("-", ".")}</time>
    {post.category && <span>{post.category}</span>}
    <span>{post.words} 字</span>
  </div>;
  return <div className="story-info">
    {post.category && <span className="story-category"><Flag aria-hidden />{post.category}</span>}
    <time dateTime={post.date}><CalendarDays aria-hidden />{post.date.replaceAll("-", ".")}</time>
    <span><Feather aria-hidden />{post.words} 字</span>
    <span lang="en"><Clock3 aria-hidden />{readingMinutes(post.words)} min read</span>
  </div>;
}

export function Feed({ items, archive = false }: { items: PreviewPost[]; archive?: boolean }) {
  // 首页首图靠右，和左侧头像错开。无图文章不改变交错顺序。
  let covers = archive ? 0 : 1;
  return items.map((post, i) => <article className="story" key={post.slug}>
    {archive && i > 0 && <div className="divider" aria-hidden="true" />}
    <ArticleLink slug={post.slug}
      className={post.cover ? (covers++ % 2 ? "illustrated reverse" : "illustrated") : "note"}>
      {post.cover && <StoryCover cover={post.cover} />}
      <Byline post={post} archive={archive} />
      <StoryTitle slug={post.slug}>{post.title}</StoryTitle>
      {(post.summary || post.excerpt) && <p>{(post.summary || post.excerpt)?.split(/(?<=[，。！？；])/u).map((part, j) =>
        part.length <= 16 ? <span key={j}>{part}</span> : part
      )}</p>}
      {!archive && !!post.tags?.length && <ul aria-label="标签" className="story-tags">
        {post.tags.map(tag => <li key={tag}><Tag aria-hidden />{tag}</li>)}
      </ul>}
    </ArticleLink>
    <EditPost slug={post.slug} inList />
  </article>);
}
