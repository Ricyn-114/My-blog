import { useEffect, useRef, useState } from "react";
import { blank, publicPath, type DocumentFields } from "@/features/studio/document";
import { savePost } from "./actions";

export type Initial = {
  initial: DocumentFields;
  id: string;
  revision: number;
  published: boolean;
};
type Copy = { fields: DocumentFields; revision: number; clientId: string };
const storageKey = (id: string) => "ricyn:writer:" + (id || "new");

export function useDraft({ initial, id, revision, published }: Initial) {
  const [fields, setFields] = useState(initial);
  const [status, setStatus] = useState(published ? "已发布" : id ? "草稿已保存" : "新草稿");
  const [error, setError] = useState("");
  const [locked, setLocked] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [copy, setCopy] = useState<Copy>();
  const [storageFailed, setStorageFailed] = useState(false);
  const state = useRef({
    id, revision, fields: initial, clientId: "", dirty: false, running: false,
    uploading: false, publishing: false, composing: false, failed: false, timer: 0,
  });

  function backup() {
    const s = state.current;
    try {
      const key = storageKey(s.id);
      if (s.dirty) sessionStorage.setItem(key, JSON.stringify({
        fields: s.fields, revision: s.revision, clientId: s.clientId,
      }));
      else sessionStorage.removeItem(key);
    } catch { setStorageFailed(true); }
  }

  function update(changes: Partial<DocumentFields>) {
    const s = state.current;
    if (s.publishing || copy) return;
    s.clientId ||= crypto.randomUUID();
    s.fields = { ...s.fields, ...changes };
    s.dirty = true;
    setFields(s.fields);
    backup();
    window.clearTimeout(s.timer);
    setStatus("未保存");
    if (!s.failed && !s.composing) s.timer = window.setTimeout(() => void save(), 700);
  }

  // One in-flight mutation per document. Edits made during a request keep
  // their own snapshot and wait for the returned revision before saving.
  async function save(publish = false) {
    const s = state.current;
    if (s.running || s.composing || s.uploading || (!publish && !s.dirty && !s.failed)) return;
    window.clearTimeout(s.timer);
    const sent = s.fields;
    if (!s.id) s.clientId ||= crypto.randomUUID();
    const form = {
      ...sent, kind: "post", id: s.id, revision: String(s.revision),
      clientId: s.id ? "" : s.clientId, intent: publish ? "publish" : "save",
    };
    s.running = true;
    s.publishing = publish;
    s.failed = false;
    setError("");
    setLocked(true);
    setPublishing(publish);
    setStatus(publish ? "发布中…" : "保存中…");
    try {
      const result = await savePost(form);
      if ("error" in result) throw new Error(result.error);
      const creating = !s.id;
      s.id = result.id;
      s.revision = result.revision;
      s.dirty = sent !== s.fields;
      if (s.fields.slug === sent.slug && !sent.slug.trim()) {
        s.fields = { ...s.fields, slug: result.slug };
        setFields(s.fields);
      }
      backup();
      if (creating) {
        try { sessionStorage.removeItem(storageKey("")); } catch { setStorageFailed(true); }
        if (location.pathname === "/write/new") history.replaceState(null, "", "/write/" + s.id);
      }
      setStatus(s.dirty ? "未保存" : publish ? "已发布" : "草稿已保存");
      if (publish) {
        location.replace(publicPath("post", result.slug));
        return;
      }
    } catch (reason) {
      s.failed = true;
      setError(reason instanceof Error ? reason.message : "连接失败，请保留此页再重试。");
      setStatus(publish ? "发布失败" : "保存失败");
      if (s.dirty) backup();
    }
    s.running = s.publishing = false;
    setLocked(false);
    setPublishing(false);
    if (s.dirty && !s.failed) void save();
  }

  useEffect(() => {
    const s = state.current;
    let frame = 0;
    try {
      const raw = sessionStorage.getItem(storageKey(id));
      if (raw) {
        const saved: Copy = JSON.parse(raw);
        if (Number.isInteger(saved.revision) && typeof saved.clientId === "string" &&
          (Object.keys(blank) as (keyof DocumentFields)[]).every(k => typeof saved.fields?.[k] === "string"))
          frame = requestAnimationFrame(() => setCopy(saved));
      }
    } catch { frame = requestAnimationFrame(() => setStorageFailed(true)); }
    function leave(e: BeforeUnloadEvent) {
      if (!s.dirty && !s.uploading) return;
      e.preventDefault();
      e.returnValue = true;
    }
    function traverse(event: Event) {
      if ("navigationType" in event && event.navigationType === "traverse" &&
        event.cancelable && (s.dirty || s.uploading) &&
        !window.confirm("还有修改未保存或图片正在上传，确定离开吗？")) event.preventDefault();
    }
    function visibility() {
      if (document.hidden && s.dirty && !s.failed) void save();
    }
    function shortcut(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (s.dirty) void save();
      }
    }
    const navigation = "navigation" in window ? window.navigation as EventTarget : null;
    navigation?.addEventListener("navigate", traverse);
    window.addEventListener("beforeunload", leave);
    document.addEventListener("visibilitychange", visibility);
    document.addEventListener("keydown", shortcut);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(s.timer);
      navigation?.removeEventListener("navigate", traverse);
      window.removeEventListener("beforeunload", leave);
      document.removeEventListener("visibilitychange", visibility);
      document.removeEventListener("keydown", shortcut);
    };
    // The session is keyed by the mounted route. Callbacks read the current snapshot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  function resolveCopy(restore: boolean) {
    if (!copy) return;
    const s = state.current;
    if (restore) {
      if (copy.revision !== s.revision) return;
      s.clientId = copy.clientId;
      s.fields = copy.fields;
      s.dirty = true;
      setFields(s.fields);
      setStatus("未保存");
      window.clearTimeout(s.timer);
      s.timer = window.setTimeout(() => void save(), 700);
    } else backup();
    setCopy(undefined);
  }

  function composing(active: boolean) {
    const s = state.current;
    s.composing = active;
    if (!active && s.dirty && !s.failed) {
      window.clearTimeout(s.timer);
      s.timer = window.setTimeout(() => void save(), 700);
    }
  }

  function uploading(active: boolean) {
    const s = state.current;
    s.uploading = active;
    if (!active && s.dirty && !s.failed) void save();
  }

  return { fields, status, error, publishing, locked, update, save, composing, uploading, copy, resolveCopy, storageFailed };
}
