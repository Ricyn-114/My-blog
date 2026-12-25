import { ChevronDown } from "lucide-react";
import { Profile } from "@/components/profile";
import { HomeFooter } from "@/components/home-footer";
import { GlassEdge } from "@/components/scenery";
import { Feed } from "@/components/feed";
import { getPosts } from "@/server/public";
import { HomeGuestbook } from "./guestbook/messages";
import { getProfile, viewMode } from "@/server/owner";
import { EditTrigger } from "@/components/owner-tools";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [posts, profile, mode] = await Promise.all([getPosts(), getProfile(), viewMode()]);
  return <div className="home">
    <h1 className="sr-only">ricyn</h1>
    <section className="hero" style={profile.background ? { "--source": "url(/media/"+profile.background+")" } as React.CSSProperties : undefined}>
      <div className="sky" aria-hidden="true"><div className="stars" /></div>
      <GlassEdge />
      <div className="wrap">
        <a className="to-stories" href="#recent" aria-label="浏览文章列表"><ChevronDown size={32} strokeWidth={1.6} /></a>
      </div>
      {mode==="owner" && <EditTrigger mode="background" data={profile} />}
    </section>
    <div className="wrap" id="recent">
      <Profile posts={posts} />
      <div>
        <section aria-labelledby="recent-title">
          <div className="section-title"><h2 id="recent-title">文章列表</h2></div>
          {posts.length ? <Feed items={posts} /> : <p className="empty-feed">暂无文章</p>}
        </section>
        <HomeGuestbook />
      </div>
    </div>
    <HomeFooter posts={posts} />
  </div>;
}
