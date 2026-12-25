import { ArrowLeft, ArrowRight } from "lucide-react";
import { PageBanner } from "@/components/page-banner";
import Link from "next/link";
import { getPost, getPosts } from "@/server/public";
import { Outline } from "@/features/reader/outline";
import { readingMinutes } from "@/features/studio/document";
import { renderPost } from "@/features/reader/markdown";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { EditPost } from "@/components/edit-post";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{slug:string}> }) {
  const { slug } = await params;
  return { title: (await getPost(slug)).post.title };
}

export default async function Post({ params }: { params: Promise<{slug:string}> }) {
  const { slug } = await params;
  const { post, doc } = await getPost(slug);
  const posts = await getPosts();
  const markdown = doc ? doc.body : await readFile(path.join(process.cwd(), "src/preview/articles", post.slug + ".md"), "utf8");
  const { content, chapters } = renderPost(markdown);
  const index = posts.findIndex(item => item.slug === slug);
  const previous = posts[index - 1];
  const next = posts[index + 1];
  const minutes = readingMinutes(post.words);
  return <>
    <PageBanner title={post.title} slug={slug} imageId={doc?.banner}>
      <time dateTime={post.date}>{post.date.replaceAll("-", ".")}</time>
      {"　·　"}{post.words} 字{"　·　"}<span lang="en">{minutes} min read</span>
    </PageBanner>
    <div className={chapters.length ? "reading-layout with-outline" : "reading-layout"}>
      {!!chapters.length && <Outline key={slug} chapters={chapters} />}
      <article className="reader">
        <EditPost slug={slug} />
        {!chapters.length && <Link className="back-link" href="/posts"><ArrowLeft size={17} />返回文章列表</Link>}
        <div className="prose">{content}</div>
        {post.isSample && <small className="sample-notice">本地排版示例</small>}
        <nav className="adjacent" aria-label="相邻文章">
          {previous && <Link href={"/posts/" + previous.slug}>
            <span><ArrowLeft size={17} />上一篇</span>{previous.title}
          </Link>}
          {next && <Link href={"/posts/" + next.slug} className="next-story">
            <span>下一篇<ArrowRight size={17} /></span>{next.title}
          </Link>}
        </nav>
      </article>
    </div>
  </>;
}
