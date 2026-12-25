"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowDown, ArrowUp, ArrowUpRight, ChevronDown, FileText, FolderOpen, ListFilter,
  PenLine, Plus, Search, SearchX, X,
} from "lucide-react";
import type { Kind } from "@/features/studio/document";

const modified = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hour12: false,
});
const views = { all:"我的创作", post:"文章", work:"作品", drafts:"草稿箱" };
const states = { all:"全部状态", draft:"草稿", published:"已发布", changed:"有未发布修改", withdrawn:"已撤下" };

export type Manuscript = {
  id: string; kind: Kind; title: string; category: string; tags: string;
  status: Exclude<keyof typeof states, "all">; url: string | null; date: string;
};

function EmptyBook() {
  return <svg aria-hidden="true" width="124" height="90" viewBox="0 0 124 90" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
    <path d="M17 66h90M33 75h58" opacity=".2"/>
    <g transform="rotate(-10 51 39)">
      <rect x="26" y="12" width="42" height="53" rx="5" fill="var(--tint-page)"/>
      <path d="M34 12v53M23 23h7m-7 10h7m-7 10h7m-7 10h7"/>
    </g>
    <g transform="rotate(7 66 40)">
      <rect x="41" y="14" width="44" height="56" rx="5" fill="var(--panel)"/>
      <path d="M51 27h17m-17 9h24m-24 7h20m-20 7h13" opacity=".65"/>
      <path d="m72 56 3-10 24-29a4 4 0 0 1 6 5L81 51z" fill="var(--action)"/>
      <path d="m75 46 6 5m14-29 6 5" stroke="var(--action-ink)"/>
    </g>
  </svg>;
}

function Manuscripts({ entries, view }: { entries: Manuscript[]; view: keyof typeof views }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [oldest, setOldest] = useState(false);
  const scope = entries.filter(e => view === "all" || (view === "drafts" ? ["draft","changed","withdrawn"].includes(e.status) : e.kind === view));
  const search = query.trim().toLowerCase();
  const rows = scope.filter(e => (status === "all" || e.status === status) &&
    [e.title, e.category, e.tags].some(value => value.toLowerCase().includes(search)));
  if (oldest) rows.reverse();
  const work = view === "work";
  return <div className="studio-library">
    <div className="studio-intro">
      <div className="studio-heading"><h1>{views[view]}</h1><small>{scope.length}</small></div>
      <div className="studio-create">
        {(view === "all" || view === "drafts") && <Link className="studio-secondary" href="/admin/edit/new?kind=work"><FolderOpen size={16}/>新建作品</Link>}
        <Link className="studio-action" href={"/admin/edit/new?kind=" + (work ? "work" : "post")}>
          <Plus size={17}/>新建{work ? "作品" : "文章"}
        </Link>
      </div>
    </div>
    <div className="studio-filters">
      <label className="studio-search"><Search size={17}/>
        <input aria-label="搜索稿件" type="search" placeholder="搜索标题、分类或标签" value={query} onChange={e => setQuery(e.target.value)}/>
        {query && <button type="button" aria-label="清空搜索" onClick={() => setQuery("")}><X size={15}/></button>}
      </label>
      {view !== "drafts" && <label className="studio-filter">
        <ListFilter size={16}/>
        <select aria-label="稿件状态" value={status} onChange={e => setStatus(e.target.value)}>
          {Object.entries(states).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select><ChevronDown size={15}/>
      </label>}
    </div>
    <div className="studio-columns">
      <span>标题</span><span>状态</span>
      <button onClick={() => setOldest(!oldest)} title={oldest ? "最新优先" : "最早优先"}>
        最后编辑{oldest ? <ArrowUp size={14}/> : <ArrowDown size={14}/>}
      </button>
      <span>操作</span>
    </div>
    {rows.length ? <ul aria-label="稿件列表">{rows.map(e => {
      const edit = (view === "drafts" && e.kind === "post" ? "/write/" : "/admin/edit/") + e.id;
      return <li key={e.id} className="studio-row">
        <Link href={edit} className="studio-title">
          <i data-kind={e.kind}>{e.kind === "post" ? <FileText size={19}/> : <FolderOpen size={19}/>}</i>
          <span><strong>{e.title}</strong><small>{e.kind === "post" ? "文章" : "作品"}{e.category && " · " + e.category}</small></span>
        </Link>
        <span className="studio-status" data-state={e.status}>{states[e.status]}</span>
        <time dateTime={e.date}>{modified.format(new Date(e.date))}</time>
        <div className="studio-row-actions">
          {e.url && <Link href={e.url} target="_blank" rel="noopener noreferrer" title="查看已发布版本" aria-label={"查看已发布版本 " + e.title}><ArrowUpRight size={17}/></Link>}
          <Link href={edit} title="编辑" aria-label={"编辑 " + e.title}><PenLine size={16}/></Link>
        </div>
      </li>;
    })}</ul> : <div className="studio-empty">
      {search || status !== "all" ? <>
        <SearchX size={34}/><h2>没有匹配的稿件</h2>
        <button onClick={() => { setQuery(""); setStatus("all"); }}>清除搜索和筛选</button>
      </> : <>
        <EmptyBook/>
        <h2>{view === "drafts" ? "还没有草稿" : work ? "还没有作品" : "写下第一篇文章"}</h2>
        <p>{work ? "创建作品后，可以在这里更新进度和预览图。" : "先存为草稿，准备好了再发布。"}</p>
        <Link href={"/admin/edit/new?kind=" + (work ? "work" : "post")}>
          <PenLine size={15}/>{work ? "创建作品" : "开始写作"}
        </Link>
      </>}
    </div>}
  </div>;
}

export function Library({ entries }: { entries: Manuscript[] }) {
  const key = useSearchParams().get("view");
  const view = key === "work" || key === "drafts" || key === "post" ? key : "all";
  return <Manuscripts view={view} key={view} entries={entries}/>;
}
