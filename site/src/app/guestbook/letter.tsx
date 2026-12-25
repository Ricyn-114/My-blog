"use client";

import { useRef, useState } from "react";
import { Send, Smile, UserRound } from "lucide-react";
import { leaveMessage } from "./actions";
import styles from "./guestbook.module.css";

const emojis = ["🙂", "😄", "🥹", "😂", "🤔", "😎", "😮", "😭", "👋", "👍", "🎉", "❤️"];

export function Letter({ compact = false }: { compact?: boolean }) {
  const [body, setBody] = useState("");
  const [nickname, setNickname] = useState("");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [open, setOpen] = useState(false);
  const editor = useRef<HTMLTextAreaElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const initial = Array.from(nickname.trim())[0];

  function insert(emoji: string) {
    const field = editor.current;
    if (!field || pending) return;
    const { selectionStart: start, selectionEnd: end } = field;
    setOpen(false);
    field.focus();
    if (body.length - (end - start) + emoji.length > field.maxLength) {
      setNotice("剩余字数不足，请删减后再添加表情。");
      return;
    }
    setBody(body.slice(0, start) + emoji + body.slice(end));
    setNotice("");
    requestAnimationFrame(() => field.setSelectionRange(start + emoji.length, start + emoji.length));
  }

  return <form className={styles.editor} aria-label="发表留言" onChange={() => setNotice("")} onSubmit={async event => {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    setOpen(false);
    setPending(true);
    try {
      const error = await leaveMessage(data);
      if (!error) setBody("");
      setNotice(error ?? "留言已送达。");
    } catch {
      setNotice("连接中断，文字还在，请稍后重试。");
    } finally {
      setPending(false);
    }
  }}>
    <textarea ref={editor} name="body" aria-label="留言" placeholder="说点什么吧…" rows={compact ? 2 : 3}
      required maxLength={500} readOnly={pending} value={body} onChange={e => setBody(e.target.value)}
      onKeyDown={e => {
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
          e.preventDefault();
          e.currentTarget.form?.requestSubmit();
        }
      }} />
    <div className={styles.bottom}>
      <label className={styles.identity}>
        <span aria-hidden>{initial || <UserRound size={17} strokeWidth={1.7} />}</span>
        <input name="nickname" aria-label="昵称" placeholder="你的昵称" autoComplete="nickname"
          required maxLength={24} readOnly={pending} value={nickname} onChange={e => setNickname(e.target.value)} />
      </label>
      <div className={styles.picker}
        onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
        onKeyDown={e => {
          if (e.key === "Escape") {
            setOpen(false);
            toggle.current?.focus();
          }
        }}>
        <button ref={toggle} type="button" aria-label="表情" title="表情" aria-expanded={open}
          disabled={pending} onClick={() => setOpen(value => !value)}><Smile size={21} aria-hidden /></button>
        {open && <div role="group" aria-label="常用表情">
          {emojis.map(emoji => <button key={emoji} type="button"
            onMouseDown={e => e.preventDefault()} onClick={() => insert(emoji)}>{emoji}</button>)}
        </div>}
      </div>
      <small>{body.length} / 500</small>
      <button className={styles.submit} type="submit" disabled={pending}>
        <Send size={16} strokeWidth={1.8} aria-hidden />
        {pending ? "发送中" : "发送留言"}
      </button>
    </div>
    {notice && <p role="status">{notice}</p>}
  </form>;
}
