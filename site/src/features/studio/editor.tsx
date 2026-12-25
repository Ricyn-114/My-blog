"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight, Bold, CodeXml, Heading2, Heading3, ImagePlus, Italic, Link2,
  List, ListOrdered, PanelRight, Quote, SquareCode, X,
} from "lucide-react";
import { persistAction, previewAction } from "@/app/admin/actions";
import {
  mediaPath, publicPath, section, statuses, wordCount, type DocumentFields, type Kind,
} from "./document";
import { useDraftRecovery } from "./use-draft-recovery";
import styles from "./editor.module.css";

type EditorProps = {
  kind: Kind;
  initial: DocumentFields;
  id: string;
  revision: number;
  live: string | null;
  initialNotice?: string;
};

type Intent = "save" | "publish" | "withdraw";
type Target = "cover" | "banner" | "body";
const modes = ["编辑", "分栏", "预览"] as const;
const formats = [
  ["二级标题", Heading2, "## ", "", "标题"],
  ["三级标题", Heading3, "### ", "", "标题"],
  ["粗体", Bold, "**", "**", "粗体"],
  ["斜体", Italic, "*", "*", "斜体"],
  ["引用", Quote, "> ", "", "引用"],
  ["无序列表", List, "- ", "", "列表项"],
  ["有序列表", ListOrdered, "1. ", "", "列表项"],
  ["链接", Link2, "[", "](https://)", "链接文字"],
  ["行内代码", CodeXml, "`", "`", "代码"],
  ["代码块", SquareCode, "```\n", "\n```", "代码"],
] as const;

function useUnsavedChanges(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    function confirmLeave(event: Event) {
      if (!window.confirm("还有改动未保存，确定离开编辑页吗？")) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    function follow(event: MouseEvent) {
      if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey ||
          event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!link || link.target === "_blank" || link.hasAttribute("download") ||
          link.getAttribute("href")?.startsWith("#")) return;
      confirmLeave(event);
    }
    function signOut(event: SubmitEvent) {
      if (event.target instanceof HTMLFormElement && event.target.closest(".studio-bar")) confirmLeave(event);
    }
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", follow, true);
    document.addEventListener("submit", signOut, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", follow, true);
      document.removeEventListener("submit", signOut, true);
    };
  }, [dirty]);
}

function Preview({ body, source }: { body: string; source?: RefObject<HTMLTextAreaElement | null> }) {
  const pane = useRef<HTMLDivElement>(null);
  const [result, setResult] = useState<{ body: string; content: ReactNode }>();
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!body.trim()) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const content = await previewAction(body);
        if (active) setResult({ body, content });
      } catch {
        if (active) setResult({ body, content: null });
      }
    }, 450);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [body, retry]);

  useEffect(() => {
    const editor = source?.current;
    const preview = pane.current;
    if (!editor || !preview) return;
    // Markdown 和排版结果高度不同，按各自可滚动的距离换算。图片加载后再校准。
    const sync = () => {
      const range = editor.scrollHeight - editor.clientHeight;
      const progress = range > 0 ? editor.scrollTop / range : 0;
      preview.scrollTop = progress * (preview.scrollHeight - preview.clientHeight);
    };
    const observer = new ResizeObserver(sync);
    observer.observe(editor);
    if (preview.firstElementChild) observer.observe(preview.firstElementChild);
    editor.addEventListener("scroll", sync, { passive: true });
    sync();
    return () => {
      observer.disconnect();
      editor.removeEventListener("scroll", sync);
    };
  }, [source, result]);

  const pending = result?.body !== body;
  return <div ref={pane} className={styles.preview} aria-label="正文预览" aria-busy={!!body.trim() && pending}>
    {!body.trim() ? <p className={styles.muted}>正文预览会显示在这里</p>
      : result?.content ?? (pending ? <p className={styles.muted}>正在排版…</p>
        : <button type="button" onClick={() => { setResult(undefined); setRetry(n => n + 1); }}>
          预览失败，点击重试
        </button>)}
  </div>;
}

export function Editor({ kind, initial, id, revision, live, initialNotice = "" }: EditorProps) {
  const router = useRouter();
  const work = kind === "work";
  const [fields, setFields] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [record, setRecord] = useState({ id, revision, live });
  const [mode, setMode] = useState<typeof modes[number]>("分栏");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsButton = useRef<HTMLButtonElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  const [saving, setSaving] = useState<Intent | null>(null);
  const [uploading, setUploading] = useState<Target | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(initialNotice);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const destination = useRef<Target>("body");
  const dirty = (Object.keys(fields) as (keyof DocumentFields)[]).some(key => fields[key] !== saved[key]);
  const busy = !!(saving || uploading);
  const recovery = useDraftRecovery({ id: record.id, kind, revision: record.revision, fields, dirty, setFields });
  useUnsavedChanges(dirty || busy);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing) return;
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (!event.repeat) saveButton.current?.click();
      } else if (event.key === "Escape" && settingsOpen) {
        setSettingsOpen(false);
        settingsButton.current?.focus();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [settingsOpen]);

  function change(key: keyof DocumentFields, value: string) {
    setFields(current => ({ ...current, [key]: value }));
    setNotice("");
    setError("");
  }

  async function persist(intent: Intent) {
    if (busy || recovery.pending) return;
    if (intent === "withdraw" && !window.confirm("确定撤下这" + (work ? "件作品" : "篇文章") +
      "吗？撤下后访客将无法访问，之后可以重新发布。")) return;
    setSaving(intent);
    setError("");
    setNotice("");
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.set(key, value);
    form.set("kind", kind);
    form.set("id", record.id);
    form.set("revision", String(record.revision));
    form.set("intent", intent);
    try {
      const result = await persistAction(form);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      const { id, revision, live, slug } = result;
      setRecord({ id, revision, live });
      // Merge only the server-generated slug. Typing during a save belongs to the next draft.
      setSaved({ ...fields, slug });
      setFields(current => current.slug === fields.slug ? { ...current, slug } : current);
      if (id !== record.id) router.replace("/admin/edit/" + id, { scroll: false });
      setNotice(intent === "publish" ? "已发布" : intent === "withdraw" ? "已撤下" : "草稿已保存");
    } catch {
      setError("未能确认保存结果，请检查网络后重试。");
    } finally {
      setSaving(null);
    }
  }

  function insert(before: string, after: string, placeholder: string, image = false) {
    const input = textarea.current;
    if (!input) return;
    const { value, selectionStart: start, selectionEnd: end } = input;
    let text = value.slice(start, end) || placeholder;
    const prefix = value.slice(0, start);
    const suffix = value.slice(end);
    if (image) text = text.replace(/[\[\]\n]/g, " ");
    if (!after) {
      const lines = text.split("\n");
      text = lines.map((line, i) => !i ? line : (before === "1. " ? (i + 1) + ". " : before) + line).join("\n");
    }
    if (!after || image || before.endsWith("\n")) {
      if (prefix && !prefix.endsWith("\n")) before = "\n" + before;
      if (suffix && !suffix.startsWith("\n")) after += "\n";
    }
    change("body", prefix + before + text + after + suffix);
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(start + before.length, start + before.length + text.length);
    });
  }

  function choose(target: Target) {
    destination.current = target;
    picker.current?.click();
  }

  async function upload(file: File, target: Target) {
    setNotice("");
    if (file.size > 8 * 1024 * 1024) {
      setError("图片不能超过 8 MB。");
      return;
    }
    setError("");
    setUploading(target);
    try {
      const data = new FormData();
      data.set("file", file);
      const response = await fetch("/admin/upload", { method: "POST", body: data });
      const result = await response.json();
      if (!response.ok || !result.id) {
        setError(result.error || "图片上传失败，请重新选择。");
        return;
      }
      if (target === "body") insert("![", "](" + mediaPath(result.id) + ")", "图片说明", true);
      else change(target, result.id);
    } catch {
      setError("上传失败，请检查网络后重试。");
    } finally {
      setUploading(null);
    }
  }

  function imageField(key: "cover" | "banner", label: string) {
    const path = fields[key] && mediaPath(fields[key]);
    return <div className={styles.imageField}>
      <span>{label}</span>
      <button type="button" className={styles.pick} disabled={busy}
        aria-label={(path ? "替换" : "上传") + label} onClick={() => choose(key)}
        style={path ? { backgroundImage: 'url("' + path + '")' } : undefined}>
        {!path && <><ImagePlus size={18} />上传</>}
      </button>
      {path && <button type="button" disabled={busy} className={styles.remove}
        aria-label={"移除" + label} onClick={() => change(key, "")}><X size={15} /></button>}
    </div>;
  }

  const images = Array.from(fields.body.matchAll(/!\[([^\]\n]*)\]\((\/media\/[\w.-]+)\)/g));
  return <div className={styles.editor}>
    <div className={styles.actions} inert={recovery.pending}>
      <h1>{record.id ? "编辑" : "新建"}{work ? "作品" : "文章"}</h1>
      <span className={styles.feedback} role="status">
        {uploading ? "正在上传图片…" : saving ? "正在提交…" : dirty ? "有未保存的改动" :
          notice || (record.id ? "已保存" : "未保存")}
      </span>
      <div className={styles.modes} role="group" aria-label="编辑视图">
        {modes.map(name => <button type="button" key={name} aria-pressed={mode === name}
          onClick={() => setMode(name)}>{name}</button>)}
      </div>
      <button type="button" ref={settingsButton} className={styles.toggle} aria-label="发布设置"
        title="发布设置" aria-expanded={settingsOpen} aria-controls="publish-settings"
        onClick={() => setSettingsOpen(open => !open)}>
        <PanelRight size={17} aria-hidden /><span>发布设置</span>
      </button>
      {record.live && <button type="button" disabled={busy} onClick={() => persist("withdraw")}>撤下</button>}
      <button type="button" ref={saveButton} disabled={busy} className={styles.save} title="存草稿 (Ctrl / ⌘ + S)"
        aria-keyshortcuts="Control+S Meta+S" onClick={() => persist("save")}>存草稿</button>
      <button type="button" disabled={busy} className={styles.publish} onClick={() => persist("publish")}>
        {record.live ? "发布更新" : "发布"}
      </button>
    </div>
    {recovery.prompt}
    {error && <p className={styles.error} role="alert">{error}</p>}
    <input ref={picker} hidden type="file" accept="image/jpeg,image/png,image/webp" aria-label="选择图片" onChange={event => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (file) void upload(file, destination.current);
    }} />
    <div className={styles.layout} inert={recovery.pending || (!id && !!(saving || record.id))}>
      <section className={styles.page} aria-label="内容">
        <input className={styles.title} aria-label={work ? "作品名称" : "文章标题"}
          placeholder={work ? "作品名称" : "文章标题"} value={fields.title}
          onChange={event => change("title", event.target.value)} />
        <div className={styles.toolbar}>
          <div className={styles.tools} role="group" aria-label="Markdown 格式">
            {formats.map(([label, Icon, before, after, placeholder]) =>
              <button type="button" key={label} title={label} aria-label={label} disabled={mode === "预览"}
                onClick={() => insert(before, after, placeholder)}><Icon size={17} /></button>)}
            <button type="button" title="插入图片" aria-label="插入图片" disabled={busy || mode === "预览"}
              onClick={() => choose("body")}><ImagePlus size={18} /></button>
          </div>
        </div>
        <div className={styles.panes}>
          <textarea hidden={mode === "预览"} ref={textarea} aria-label={work ? "作品详情" : "正文"}
            placeholder={work ? "用 Markdown 写下作品详情…" : "用 Markdown 写下正文…"}
            value={fields.body} onChange={event => change("body", event.target.value)} />
          {mode !== "编辑" && <Preview body={fields.body} source={mode === "分栏" ? textarea : undefined} />}
        </div>
        <div className={styles.count}>Markdown <span>{wordCount(fields.body)} 字</span></div>
        {images.length > 0 && <div className={styles.images}>
          {images.map(([markdown, alt, path], index) =>
            <button type="button" key={index} title={"移除正文插图 " + (index + 1)}
              aria-label={"移除正文插图 " + (index + 1)} onClick={() => {
                const start = images[index].index;
                change("body", fields.body.slice(0, start) + fields.body.slice(start + markdown.length));
              }}>
              <span style={{ backgroundImage: 'url("' + path + '")' }} />
              {alt || "插图 " + (index + 1)}<X size={14} />
            </button>)}
        </div>}
      </section>

      <aside id="publish-settings" hidden={!settingsOpen} className={styles.settings} aria-label="发布设置">
        <div className={styles.state}>
          <h2>发布设置</h2>
          {record.live ? <a href={publicPath(kind, record.live)} target="_blank" rel="noopener noreferrer">
            查看已发布版本<ArrowUpRight size={14} />
          </a> : <span>未发布</span>}
          <button type="button" aria-label="关闭发布设置" onClick={() => {
            setSettingsOpen(false);
            settingsButton.current?.focus();
          }}><X size={17} /></button>
        </div>
        <label>{work ? "一句话简介" : "摘要"}
          <textarea rows={2} value={fields.summary} placeholder={work ? "发布时必填" : "留空时自动摘取正文"}
            onChange={event => change("summary", event.target.value)} />
        </label>
        {work ? <>
          <div className={styles.pair}>
            <label>项目状态
              <select value={fields.status} onChange={event => change("status", event.target.value)}>
                {statuses.map(status => <option key={status}>{status}</option>)}
              </select>
            </label>
            <label>排序
              <input type="number" min={0} max={999999} value={fields.order} onChange={event => change("order", event.target.value)} />
            </label>
          </div>
          <label>线上地址
            <input type="url" placeholder="已上线时展示" value={fields.website}
              onChange={event => change("website", event.target.value)} />
          </label>
          <label>源码地址
            <input type="url" placeholder="https://" value={fields.source}
              onChange={event => change("source", event.target.value)} />
          </label>
        </> : <>
          <label>分类
            <input placeholder="选填" value={fields.category}
              onChange={event => change("category", event.target.value)} />
          </label>
          <label>标签
            <input maxLength={160} placeholder="选填，用逗号分隔" value={fields.tags}
              onChange={event => change("tags", event.target.value)} />
          </label>
        </>}
        <label>公开链接
          <span className={styles.slug}>/{section(kind)}/
            <input aria-label="公开链接" value={fields.slug} placeholder="留空自动生成"
              onChange={event => change("slug", event.target.value)} />
          </span>
        </label>
        <div className={styles.pair}>
          {imageField("cover", work ? "作品预览图" : "封面")}
          {imageField("banner", "页头图")}
        </div>
        <p className={styles.muted}>支持 JPG、PNG、WebP，单张不超过 8 MB。</p>
      </aside>
    </div>
  </div>;
}
