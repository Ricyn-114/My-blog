"use client";

import { useEffect, useRef, useState } from "react";
import { History } from "lucide-react";
import { blank, type DocumentFields, type Kind } from "./document";

type Snapshot = { revision: number; fields: DocumentFields };
type Draft = Snapshot & {
  id: string;
  kind: Kind;
  dirty: boolean;
  setFields: (fields: DocumentFields) => void;
};

// Keep a per-tab copy, never publish or replace the author's database draft here.
export function useDraftRecovery({ id, kind, revision, fields, dirty, setFields }: Draft) {
  const key = "ricyn:recovery:" + kind + ":" + (id || "new");
  const [copy, setCopy] = useState<Snapshot | null>(null);
  const [failed, setFailed] = useState(false);
  const writing = useRef("");

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(key);
      if (!raw) return;
      const value: Snapshot = JSON.parse(raw);
      const keys = Object.keys(blank) as (keyof DocumentFields)[];
      if (!Number.isInteger(value.revision) || !keys.every(k => typeof value.fields?.[k] === "string")) return;
      const frame = requestAnimationFrame(() => setCopy(value));
      return () => cancelAnimationFrame(frame);
    } catch {
      const frame = requestAnimationFrame(() => setFailed(true));
      return () => cancelAnimationFrame(frame);
    }
  }, [key]);

  useEffect(() => {
    if (copy) return;
    try {
      // A successful first save changes the temporary "new" key to the row ID.
      if (writing.current && writing.current !== key) {
        sessionStorage.removeItem(writing.current);
        writing.current = "";
      }
      if (dirty) {
        sessionStorage.setItem(key, JSON.stringify({ revision, fields }));
        writing.current = key;
      } else if (writing.current) {
        sessionStorage.removeItem(key);
        writing.current = "";
      }
    } catch {
      const frame = requestAnimationFrame(() => setFailed(true));
      return () => cancelAnimationFrame(frame);
    }
  }, [key, fields, revision, dirty, copy]);

  if (failed) return { pending: false, prompt: <p className="studio-recovery" role="alert">浏览器无法暂存修改，请及时手动存草稿。</p> };
  if (!copy) return { pending: false, prompt: null };
  // Resolve the old copy before a second draft can claim the same storage key.
  const prompt = <div className="studio-recovery" role="region" aria-label="未保存的草稿">
    <History size={17} aria-hidden />
    <span>{copy.revision === revision ? "发现未保存的修改，请先选择恢复或丢弃" : "服务器版本已变化，请下载副本后手动合并"}
      {copy.fields.title && " · " + copy.fields.title}</span>
    {copy.revision !== revision
      ? <a download="draft.json" href={"data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify(copy.fields, null, 2))}>下载副本</a>
      : <button type="button" onClick={() => {
      if (dirty && !confirm("恢复会替换编辑区的内容，已保存的版本不变。确定恢复吗？")) return;
      writing.current = key;
      setFields(copy.fields);
      setCopy(null);
    }}>恢复草稿</button>}
    <button type="button" onClick={() => {
      if (!confirm("确定丢弃这份临时草稿吗？")) return;
      writing.current = key;
      setCopy(null);
    }}>丢弃</button>
  </div>;
  return { pending: true, prompt };
}
