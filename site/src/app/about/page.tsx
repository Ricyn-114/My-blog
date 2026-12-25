import Link from "next/link";
import { PageBanner } from "@/components/page-banner";
import { WithProfile } from "@/components/profile";
import styles from "./about.module.css";
import { getProfile, viewMode, defaults } from "@/server/owner";
import { EditTrigger } from "@/components/owner-tools";

export const metadata = { title: "关于我" };
export const dynamic = "force-dynamic";

function paragraphs(text: string) {
  return text.split(/\n\s*\n/).filter(Boolean).map((p,index)=><p key={index} style={{ whiteSpace:"pre-line", overflowWrap:"anywhere" }}>
    {text===defaults.intro ? p.split(/(作品)/).map((part,i)=>part==="作品"?<Link key={i} href="/works">{part}</Link>:part) : p}
  </p>);
}

export default async function About() {
  const profile = await getProfile();
  return <div className={styles.page}>
    <PageBanner title="关于我" />
    <WithProfile>
      <article className={styles.bio}>
        <h2>你好，这里是 {profile.name}</h2>
        {paragraphs(profile.intro)}
        {profile.intro!==defaults.intro && <p><Link href="/works">查看作品</Link></p>}
        <h3>关于这个小站</h3>
        {paragraphs(profile.site)}
        <p>感兴趣的话，就<Link href="/posts">随便逛逛</Link>吧。</p>
        {await viewMode()==="owner" && <EditTrigger mode="about" data={profile}/>}
      </article>
    </WithProfile>
  </div>;
}
