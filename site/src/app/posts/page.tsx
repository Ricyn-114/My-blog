import { Feed } from "@/components/feed";
import { PageBanner } from "@/components/page-banner";
import { getPosts } from "@/server/public";
import Link from "next/link";

export const metadata = { title: "全部文章" };

export const dynamic = "force-dynamic";

export default async function Archive() {
  const posts = await getPosts();
  const years = [...new Set(posts.map(post => post.date.slice(0, 4)))];
  return <>
    <PageBanner title="全部文章" />
    <div className="wrap inner archive">
      {!posts.length && <p>暂无文章。<Link href="/">返回首页</Link></p>}
      {years.map(year => <section key={year}>
        <h2>{year}</h2>
        <Feed items={posts.filter(post => post.date.startsWith(year))} archive />
      </section>)}
    </div>
  </>;
}
