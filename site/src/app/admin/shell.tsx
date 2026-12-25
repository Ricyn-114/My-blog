"use client";

import { type ReactNode, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ArrowUpRight, FilePenLine, Files, FolderOpen, Globe2, LogOut, Menu,
  MessagesSquare, Newspaper, PanelLeftClose, PanelLeftOpen, X,
} from "lucide-react";
import { Theme } from "@/components/theme";
import { signOut } from "./actions";

const menu = [
  ["all", "我的创作", Files],
  ["post", "文章", Newspaper],
  ["work", "作品", FolderOpen],
  ["drafts", "草稿箱", FilePenLine],
] as const;

function Brand() {
  return <Link className="studio-mark" href="/admin" aria-label="ricyn 写作室">
    <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="var(--action)"/>
      <path d="M6.5 9.5c4-.4 6.9.3 9.5 2.5 2.6-2.2 5.5-2.9 9.5-2.5v13c-4-.4-6.9.3-9.5 2.5-2.6-2.2-5.5-2.9-9.5-2.5z" fill="var(--action-ink)"/>
      <path d="M16 12v13m3-10 4-1.3M19 18l3-1" stroke="var(--action)" strokeWidth="1.4" strokeLinecap="round"/>
      <path d="m19 8 3.7-3.5" stroke="var(--action-ink)" strokeWidth="1.8" strokeLinecap="round"/>
    </svg>
    <span>ricyn <b>写作室</b></span>
  </Link>;
}

export function StudioShell({ children, signedIn }: { children: ReactNode; signedIn: boolean }) {
  const pathname = usePathname();
  const view = useSearchParams().get("view") || "all";
  const editing = pathname.startsWith("/admin/edit/");
  const [compact, setCompact] = useState(false);
  const [wideEditor, setWideEditor] = useState(false);
  const [open, setOpen] = useState(false);
  const narrow = editing ? !wideEditor : compact;
  if (!signedIn) return <div className="studio studio-public">
    <div className="studio-visitor"><Brand /><Link href="/">回到小站 <ArrowUpRight size={15} /></Link><Theme /></div>
    {children}
  </div>;

  return <div className="studio studio-workspace" data-narrow={narrow} data-open={open}
    onKeyDown={event => { if (event.key === "Escape" && open) setOpen(false); }}>
    <div className="studio-mobile">
      <button aria-label="打开写作室菜单" aria-expanded={open} onClick={() => setOpen(true)}><Menu size={21}/></button>
      <Brand />
    </div>
    {open && <button className="studio-backdrop" aria-label="关闭侧边栏" onClick={() => setOpen(false)} />}
    <nav className="studio-bar" aria-label="写作室导航" onClick={event => {
      if ((event.target as Element).closest("a")) setOpen(false);
    }}>
      <div className="studio-brand-row">
        <Brand />
        <button className="studio-resize" aria-label={narrow ? "展开侧边栏" : "收起侧边栏"}
          title={narrow ? "展开侧边栏" : "收起侧边栏"}
          onClick={() => editing ? setWideEditor(!wideEditor) : setCompact(!compact)}>
          {narrow ? <PanelLeftOpen size={18}/> : <PanelLeftClose size={18}/>}
        </button>
        <button className="studio-close" aria-label="关闭菜单" onClick={() => setOpen(false)}><X size={20}/></button>
      </div>
      <div className="studio-links">
        {menu.map(([key, name, Icon]) => <Link key={key} aria-label={name} title={name}
          href={key === "all" ? "/admin" : "/admin?view=" + key}
          aria-current={!editing && view === key ? "page" : undefined}>
          <Icon size={18} /><span>{name}</span>
        </Link>)}
        <div className="studio-rule" />
        <Link href="/guestbook" aria-label="管理留言" title="管理留言"><MessagesSquare size={18}/><span>管理留言</span><ArrowUpRight size={14}/></Link>
      </div>
      <div className="studio-links studio-bottom">
        <Link href="/" title="回到小站" aria-label="回到小站"><Globe2 size={18}/><span>回到小站</span><ArrowUpRight size={14}/></Link>
        <div className="studio-theme" title="切换深浅主题"><Theme/><span>切换主题</span></div>
      </div>
      <div className="studio-account">
        <span className="studio-avatar">r</span><span>ricyn</span>
        <form action={signOut}><button aria-label="退出登录" title="退出登录"><LogOut size={17}/></button></form>
      </div>
    </nav>
    <div className="studio-main">{children}</div>
  </div>;
}
