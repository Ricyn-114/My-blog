import Link from "next/link";
import type { ReactNode } from "react";
import { Github } from "lucide-react";
import type { PreviewPost } from "@/preview/content";
import { getPosts } from "@/server/public";
import { getProfile, viewMode } from "@/server/owner";
import { EditTrigger } from "./owner-tools";

export async function WithProfile({ children }: { children: ReactNode }) {
  return <div className="profile-columns">
    <Profile posts={await getPosts()} />
    <div className="profile-content">{children}</div>
  </div>;
}

export async function Profile({ posts }: { posts: PreviewPost[] }) {
  const profile = await getProfile();
  const {name,bio,avatar} = profile;
  const categoryCount = new Set(posts.map(post => post.category?.trim()).filter(Boolean)).size;
  const tagCount = new Set(posts.flatMap(post => post.tags ?? []).map(tag => tag.trim()).filter(Boolean)).size;

  return <aside className="profile" aria-label={name+" 的个人信息"}>
    <Link href="/about" className="portrait" aria-label={"认识 "+name}
      style={avatar ? { background: "url(/media/"+avatar+") center / cover" } : undefined} />
    <strong className="profile-name">{name}</strong>
    {bio && <p className="profile-description">{bio}</p>}
    <div className="social">
      <a aria-label="GitHub 个人主页" title="GitHub" href="https://github.com/Ricyn-114" target="_blank" rel="noopener noreferrer">
        <Github size={23} aria-hidden="true" />
      </a>
      <a aria-label="哔哩哔哩个人空间" title="哔哩哔哩" href="https://space.bilibili.com/1122179732" target="_blank" rel="noopener noreferrer">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M6 2.4 9.6 6 M18 2.4 14.4 6 M8 12v3 M16 12v3" />
          <rect x="1.5" y="6" width="21" height="15.5" rx="4.4" />
        </svg>
      </a>
    </div>
    <dl className="profile-stats">
      <div>
        <dt>文章</dt>
        <dd><Link href="/posts" aria-label={`查看全部 ${posts.length} 篇文章`}>{posts.length}</Link></dd>
      </div>
      {categoryCount > 0 && <div><dt>分类</dt><dd>{categoryCount}</dd></div>}
      {tagCount > 0 && <div><dt>标签</dt><dd>{tagCount}</dd></div>}
    </dl>
    {await viewMode()==="owner" && <EditTrigger mode="profile" data={profile} />}
  </aside>;
}
