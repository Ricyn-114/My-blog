"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronDown, CodeXml, Eye, PenLine, SlidersHorizontal } from "lucide-react";
import { Theme } from "@/components/theme";
import { mediaPath, postTags, readingMinutes, wordCount } from "@/features/studio/document";
import { useDraft, type Initial } from "./use-draft";
import { Composer } from "./composer";
import { simple } from "./blocks";
import { Outline } from "./outline";
import { previewPost } from "./actions";

const sea = "/local-preview/sea-1213.webp";

export function Writer(props: Initial) {
  const draft = useDraft(props);
  const { fields, update, copy } = draft;
  const [raw, setRaw] = useState(() => !simple(props.initial.body));
  const [preview, setPreview] = useState<ReactNode>(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState("");
  const timer = useRef(0);
  const confirm = useRef<HTMLDialogElement>(null);
  const count = wordCount(fields.body);
  const busy = uploading || loading || !!copy || draft.publishing;
  const notify = useCallback((value: string) => {
    window.clearTimeout(timer.current);
    setToast(value);
    timer.current = window.setTimeout(() => setToast(""), 4000);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function showPreview() {
    if (!fields.body.trim()) return notify("先写一点正文再预览。");
    setLoading(true);
    try {
      const result = await previewPost(fields.body);
      if ("error" in result) return notify(result.error || "预览失败。");
      setPreview(result.content);
      window.scrollTo({ top: 0, behavior: "instant" });
    } catch { notify("未能预览，请检查连接或重新登录。"); }
    finally { setLoading(false); }
  }

  async function upload(file: File, done: (id: string) => void) {
    if (busy || preview) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 8 * 1024 * 1024)
      return notify("请选择 8 MB 以内的 JPG、PNG 或 WebP 图片。");
    const data = new FormData();
    data.set("file", file);
    draft.uploading(true);
    setUploading(true);
    try {
      const response = await fetch("/admin/upload", { method: "POST", body: data });
      const result = await response.json();
      if (!response.ok || !/^[a-z0-9]{20,36}$/.test(result.id))
        return notify(result.error || "图片上传失败，请重试。");
      done(result.id);
    } catch { notify("图片上传失败，请检查连接或重新登录。"); }
    finally {
      draft.uploading(false);
      setUploading(false);
    }
  }

  function picture(key: "cover" | "banner", label: string) {
    const image = fields[key] ? mediaPath(fields[key]) : key === "banner" ? sea : "";
    return <div className="picture" onDragOver={e => e.preventDefault()} onDrop={e => {
      e.preventDefault();
      const file = e.dataTransfer.files[0];
      if (file) void upload(file, id => update({ [key]: id }));
    }}>
      <button className="pick" style={image ? { backgroundImage: "linear-gradient(#14132755,#14132755),url(" + image + ")" } : undefined}
        onClick={() => document.getElementById(key + "File")?.click()}>
        {fields[key] ? "更换" : "设置"}{label}
      </button>
      <input type="file" hidden id={key + "File"} aria-label={label} accept="image/jpeg,image/png,image/webp"
        onChange={e => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void upload(file, id => update({ [key]: id }));
        }} />
      {fields[key] && <button className="reset" onClick={() => update({ [key]: "" })}>
        {key === "cover" ? "移除列表封面" : "恢复海边横幅"}
      </button>}
    </div>;
  }

  function home() {
    return !draft.error && draft.status !== "未保存" && !draft.locked && !uploading ||
      window.confirm("还有修改未保存或图片正在上传，确定离开吗？");
  }

  return <div className="ricyn-writer"
    onCompositionStart={() => draft.composing(true)} onCompositionEnd={() => draft.composing(false)}
    onDragOver={e => e.preventDefault()} onDrop={e => e.preventDefault()}>
    <header>
      <Link href="/" className="brand" aria-label="返回首页" onNavigate={e => { if (!home()) e.preventDefault(); }}>ricyn</Link>
      <nav className="glass" aria-label="文章操作">
        <Link href="/" className="home" onNavigate={e => { if (!home()) e.preventDefault(); }}><ArrowLeft />首页</Link>
        <span className="rule" />
        <button id="state" aria-live="polite" title="保存草稿 (Ctrl+S)" disabled={busy || draft.locked}
          onClick={() => void draft.save()}>{uploading ? "上传中…" : loading ? "预览中…" : draft.status}</button>
        {preview ? <button id="resume" onClick={() => setPreview(null)}><PenLine />继续写</button> :
          <>
            <button id="source" disabled={busy} aria-pressed={raw} onClick={() => {
              if (raw && !simple(fields.body)) return notify("这篇文章含复杂格式，请点预览查看排版，源码会完整保留。");
              setRaw(!raw);
            }}><CodeXml />{raw ? "排版" : "源码"}</button>
            <button id="preview" disabled={busy} onClick={showPreview}><Eye />预览</button>
          </>}
        <button id="publish" className="primary" disabled={busy} onClick={() => {
          if (!fields.title.trim() || !fields.body.trim()) return notify("先写下标题和正文。");
          confirm.current?.showModal();
        }}>发布</button>
      </nav>
      <div id="theme" className="glass"><Theme /></div>
    </header>
    <div inert={busy}>
      <section className="banner">
        <div id="scene" className={fields.banner ? "" : "sea"}
          style={{ backgroundImage: "url(" + (fields.banner ? mediaPath(fields.banner) : sea) + ")" }} />
        <div className="heading">
          <h1>{preview ? fields.title || "未命名文章" :
            <textarea id="title" aria-label="文章标题" placeholder="写下标题" rows={1} maxLength={120}
              value={fields.title} spellCheck={false} autoFocus={!props.id}
              onChange={e => update({ title: e.target.value.replace(/[\r\n]+/g, " ") })}
              onKeyDown={e => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                  e.preventDefault();
                  document.getElementById(raw ? "markdown" : "prose")?.focus();
                }
              }} />}</h1>
          <div id="meta">{[preview ? "文章预览" : "草稿", count + " 字", count ? readingMinutes(count) + " 分钟" : "",
            ...postTags(fields.tags).slice(0, 2)].filter(Boolean).join("  ·  ")}</div>
        </div>
        <svg className="shore" viewBox="0 0 1440 80" preserveAspectRatio="none" aria-hidden="true">
          <path opacity=".32" d="M0 24Q355 98 752 43T1440 26V80H0Z" />
          <path opacity=".5" d="M0 30Q385 1 722 40T1440 18V80H0Z" />
          <path d="M0 39Q350 84 735 47T1440 33V80H0Z" />
        </svg>
      </section>
      <div className="layout">
        <article>
          <Composer body={fields.body} raw={raw} hidden={!!preview} change={body => update({ body })}
            source={setRaw} upload={upload} notify={notify} />
          {preview}
          <footer>
            <Link href="/" onNavigate={e => { if (!home()) e.preventDefault(); }}>← 返回首页</Link>
            <span>自动保存草稿 · 确认发布后公开</span>
          </footer>
        </article>
        <aside>
          <details id="settings" hidden={!!preview}>
            <summary><SlidersHorizontal />发布设置<ChevronDown /></summary>
            <div className="settingsBody">
              {picture("cover", "列表封面")}
              {picture("banner", "页头图")}
              <label>标签<input id="tags" maxLength={160} placeholder="用逗号分隔" value={fields.tags}
                onChange={e => update({ tags: e.target.value })} /></label>
              <label>摘要<textarea id="summary" rows={4} maxLength={500} placeholder="选填，留空取正文开头"
                value={fields.summary} onChange={e => update({ summary: e.target.value })} /></label>
              <label>分类<input id="category" maxLength={40} value={fields.category}
                onChange={e => update({ category: e.target.value })} /></label>
              <label>文章链接 /posts/<input id="slug" maxLength={80} value={fields.slug} placeholder="留空自动生成"
                onChange={e => update({ slug: e.target.value })} /></label>
            </div>
          </details>
          <Outline body={fields.body} raw={raw && !preview} preview={!!preview} />
        </aside>
      </div>
    </div>
    <dialog ref={confirm} aria-labelledby="confirm-heading">
      <h2 id="confirm-heading">发布文章</h2>
      <strong>{fields.title}</strong>
      <p>确认后，访客将能在首页和文章列表看到这份内容。{fields.slug && "/posts/" + fields.slug}</p>
      <div>
        <button onClick={() => confirm.current?.close()}>继续修改</button>
        <button disabled={draft.locked || busy} className="primary" onClick={() => {
          confirm.current?.close();
          void draft.save(true);
        }}>确认发布</button>
      </div>
    </dialog>
    {copy && <section className="notice" role="alert">
      <strong>此标签页还有未保存的修改 · {copy.fields.title || "未命名文章"}</strong>
      {copy.revision === props.revision ?
        <button onClick={() => { setRaw(!simple(copy.fields.body)); draft.resolveCopy(true); }}>恢复草稿</button> :
        <p>服务器版本已变化，请先下载副本，核对后再手动合并。</p>}
      <a download="draft.json" href={"data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify(copy.fields, null, 2))}>下载副本</a>
      <button onClick={() => { if (window.confirm("确定丢弃这份临时副本？")) draft.resolveCopy(false); }}>丢弃</button>
    </section>}
    {(draft.error || draft.storageFailed) && <div className="notice" role="alert">
      {draft.storageFailed && "浏览器无法暂存，请在保存成功后离开。"}
      {draft.error && <>{draft.error}
        <button disabled={draft.locked || busy} onClick={() => void draft.save()}>重试保存草稿</button>
        <a target="_blank" href="/admin" rel="noopener">重新登录</a>
        <a download="draft.json" href={"data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify(fields, null, 2))}>下载副本</a>
      </>}
    </div>}
    {toast && <div id="toast" role="status">{toast}</div>}
  </div>;
}