import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { CodeXml, Quote } from "lucide-react";
import { block, caret, current, markdown, render, simple, sourceRect, splitLine } from "./blocks";

const commands = [
  ["## ", "H2", "二级标题"], ["### ", "H3", "三级标题"], ["> ", "“", "引用"],
  ["- ", "•", "无序列表"], ["```", "</>", "代码块"], ["image", "▧", "插入图片"],
  ["---", "—", "分隔线"], ["", "¶", "正文"],
] as const;
const formats = [
  ["**", "加粗 (Ctrl+B)", <b key="b">B</b>], ["*", "斜体 (Ctrl+I)", <em key="i">I</em>],
  ["~~", "删除线", <s key="s">S</s>], ["`", "行内代码", <CodeXml key="code" />],
  ["## ", "二级标题", "H2"], ["> ", "引用", <Quote key="quote" />],
] as const;
type Menu = { rect: DOMRect; slash: boolean };
type Props = {
  body: string;
  raw: boolean;
  hidden: boolean;
  change: (text: string) => void;
  source: (raw: boolean) => void;
  upload: (file: File, done: (id: string) => void) => void;
  notify: (message: string) => void;
};

export function Composer({ body, raw, hidden, change, source, upload, notify }: Props) {
  const prose = useRef<HTMLDivElement>(null);
  const md = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const composing = useRef(false);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [active, setActive] = useState(0);
  const rendered = useRef<string | null>(null);
  const offset = useRef<number | null>(null);
  const insert = useRef<((file: File) => void) | null>(null);

  useLayoutEffect(() => {
    if (hidden) return;
    const root = prose.current!;
    const input = md.current!;
    if (raw) {
      rendered.current = null;
      const resize = () => {
        input.style.height = "auto";
        input.style.height = input.scrollHeight + "px";
      };
      resize();
      if (offset.current !== null) {
        input.focus({ preventScroll: true });
        input.setSelectionRange(offset.current, offset.current);
        offset.current = null;
      }
      window.addEventListener("resize", resize);
      return () => window.removeEventListener("resize", resize);
    }
    if (rendered.current !== body) {
      if (!simple(body) || !render(root, body)) {
        source(true);
        notify("已保留 Markdown 源码，请用预览查看完整排版。");
      } else rendered.current = body;
    }
  }, [body, hidden, raw, source, notify]);

  useLayoutEffect(() => {
    const node = pop.current;
    if (!node || !menu) return;
    const { rect, slash } = menu;
    const width = node.offsetWidth, height = node.offsetHeight;
    const above = slash ? rect.bottom + height + 16 > innerHeight : rect.top > height + 12;
    const left = rect.left + (slash ? 0 : (rect.width - width) / 2);
    node.style.left = Math.max(6, Math.min(innerWidth - width - 8, left)) + "px";
    node.style.top = Math.max(6, above ? rect.top - height - 8 : rect.bottom + 8) + "px";
  }, [menu]);

  useEffect(() => {
    function close() { setMenu(null); }
    function outside(event: PointerEvent) {
      if (!pop.current?.contains(event.target as Node)) close();
    }
    function select() {
      if (hidden || composing.current) return;
      const sel = getSelection(), root = prose.current!, input = md.current!;
      if (raw && input === document.activeElement && input.selectionEnd > input.selectionStart) {
        setMenu({ slash: false, rect: sourceRect(input, input.selectionStart) });
      } else if (!raw && sel?.rangeCount && !sel.isCollapsed &&
        root.contains(sel.anchorNode) && root.contains(sel.focusNode)) {
        setMenu({ slash: false, rect: sel.getRangeAt(0).getBoundingClientRect() });
      } else setMenu(value => value?.slash ? value : null);
    }
    document.addEventListener("selectionchange", select);
    document.addEventListener("pointerdown", outside);
    window.addEventListener("scroll", close);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("selectionchange", select);
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("scroll", close);
      window.removeEventListener("resize", close);
    };
  }, [hidden, raw]);

  function showSlash(rect: DOMRect) {
    setActive(0);
    setMenu({ slash: true, rect });
  }

  function sync() {
    const root = prose.current!;
    if (!root.childNodes.length || root.firstChild?.nodeName === "BR" && root.childNodes.length === 1) {
      const p = block();
      root.replaceChildren(p);
      caret(p);
    }
    rendered.current = markdown(root);
    change(rendered.current);
  }

  function richInput() {
    if (composing.current) return;
    setMenu(null);
    const root = prose.current!;
    if (root.querySelector(".code-input :focus")) { sync(); return; }
    // Select-all replacement can leave an unwrapped text node in the host.
    // Keep the very next slash/Enter working without moving the caret.
    if (root.childNodes.length === 1 && root.firstChild?.nodeType === Node.TEXT_NODE) {
      const text = root.firstChild;
      const selection = getSelection();
      const at = selection?.anchorNode === text ? selection.anchorOffset : text.textContent?.length ?? 0;
      const p = document.createElement("p");
      root.append(p);
      p.append(text);
      selection?.collapse(text, at);
    }
    const node = current(root);
    if (node?.tagName === "P" && !node.hasAttribute("data-bullet")) {
      const text = (node.textContent ?? "").replace(/\u00a0/g, " ");
      if (/^[/／]$/.test(text)) showSlash(node.getBoundingClientRect());
      else if (/^(###?|>|-|\*) $/.test(text)) {
        const next = block(text === "* " ? "- " : text);
        node.replaceWith(next);
        caret(next);
      } else if (/^```[\w-]* $/.test(text)) {
        const code = block(text.trim() + "\n\n```");
        node.replaceWith(code);
        code.querySelector("textarea")!.focus();
        sync();
        return;
      }
    }
    sync();
  }

  function rawInput(input: HTMLTextAreaElement) {
    setMenu(null);
    const i = input.selectionStart;
    if (!composing.current && /(?:^|\n)[/／]$/.test(input.value.slice(0, i)) &&
      (!input.value[i] || input.value[i] === "\n")) showSlash(sourceRect(input, i));
    change(input.value);
  }

  function replaceRaw(text: string, start: number, end: number, cursor = text.length) {
    const input = md.current!;
    input.focus({ preventScroll: true });
    input.setSelectionRange(start, end);
    if (!document.execCommand("insertText", false, text)) input.setRangeText(text, start, end, "end");
    input.setSelectionRange(start + cursor, start + cursor);
    change(input.value);
    setMenu(null);
  }

  // Replace only a slash/shortcut block, or the exact pasted selection.
  function replaceInSource(text: string, whole?: HTMLElement, cursor = text.length) {
    const root = prose.current!;
    const marker = crypto.randomUUID();
    if (whole) whole.replaceWith(document.createTextNode(marker));
    else {
      const sel = getSelection();
      if (!sel?.rangeCount || !root.contains(sel.getRangeAt(0).commonAncestorContainer)) return;
      const range = sel.getRangeAt(0);
      range.deleteContents();
      range.insertNode(document.createTextNode(marker));
    }
    const marked = markdown(root);
    const start = marked.indexOf(marker);
    const value = marked.replace(marker, () => text);
    offset.current = start + cursor;
    source(true);
    change(value);
  }

  function image(file?: File, target?: HTMLElement | null, slash = false) {
    const input = md.current!;
    const end = input.selectionEnd, start = input.selectionStart - Number(slash);
    const add = (item: File) => upload(item, id => {
      const line = "![插图](/media/" + id + ")";
      if (raw) {
        replaceRaw("\n\n" + line + "\n\n", Math.max(start, 0), end);
        return;
      }
      const figure = block(line), next = block(), root = prose.current!;
      if (!target || !root.contains(target)) root.append(figure, next);
      else if (slash || (!target.textContent && target.tagName === "P")) target.replaceWith(figure, next);
      else target.after(figure, next);
      caret(next);
      sync();
    });
    if (file) add(file);
    else {
      insert.current = add;
      picker.current!.value = "";
      picker.current!.click();
    }
  }

  function choose(prefix: string) {
    setMenu(null);
    const node = current(prose.current!), input = md.current!;
    if (raw && (input.selectionStart !== input.selectionEnd || !/[/／]/.test(input.value.charAt(input.selectionStart - 1)))) return;
    if (!raw && (!node || !/^[/／]$/.test(node.textContent ?? ""))) return;
    if (prefix === "image") return image(undefined, node, true);
    const code = prefix === "```";
    const text = code ? "```\n\n```" : prefix === "---" ? "---\n\n" : prefix;
    if (raw) return replaceRaw(text, input.selectionStart - 1, input.selectionEnd, code ? 4 : text.length);
    if (!node) return;
    if (code) {
      const next = block(text);
      node.replaceWith(next);
      next.querySelector("textarea")!.focus();
      sync();
      return;
    }
    const next = block(prefix);
    node.replaceWith(next);
    if (prefix === "---") {
      const p = block();
      next.after(p);
      caret(p);
    } else caret(next);
    sync();
  }

  function format(mark: string) {
    setMenu(null);
    const line = mark.endsWith(" ");
    if (raw) {
      const input = md.current!, end = input.selectionEnd;
      const start = line ? input.value.lastIndexOf("\n", input.selectionStart - 1) + 1 : input.selectionStart;
      if (start === end) return;
      const text = input.value.slice(start, end);
      return replaceRaw(mark + text + (line ? "" : mark), start, end);
    }
    const node = current(prose.current!), sel = getSelection();
    if (!node || !sel?.rangeCount || sel.isCollapsed) return;
    const range = sel.getRangeAt(0);
    if (!node.contains(range.commonAncestorContainer)) return notify("请在同一段内选择文字。");
    if (line) {
      const next = block((mark === "## " ? "H2" : "BLOCKQUOTE") === node.tagName ? "" : mark);
      next.replaceChildren(...node.childNodes);
      node.replaceWith(next);
      caret(next);
    } else if (mark === "`") {
      const code = document.createElement("code");
      code.textContent = range.toString();
      range.deleteContents();
      range.insertNode(code);
      range.setStartAfter(code);
      range.collapse(true);
    } else {
      document.execCommand(mark === "**" ? "bold" : mark === "*" ? "italic" : "strikeThrough");
      sel.collapseToEnd();
    }
    sync();
  }

  function keys(e: KeyboardEvent) {
    if (e.nativeEvent.isComposing || composing.current || e.keyCode === 229) return;
    const fence = (e.target as HTMLElement).closest(".code-input");
    if (fence) {
      if (e.key==="Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        const next=block();
        fence.after(next);
        caret(next);
        sync();
      }
      return;
    }
    if (e.key === "Escape") return setMenu(null);
    if (menu?.slash) {
      if (["ArrowDown", "ArrowUp", "Enter"].includes(e.key)) {
        e.preventDefault();
        if (e.key === "Enter") return choose(commands[active][0]);
        const index = (active + (e.key === "ArrowDown" ? 1 : -1) + commands.length) % commands.length;
        setActive(index);
        pop.current?.children[index]?.scrollIntoView({ block: "nearest" });
        return;
      }
      setMenu(null);
    }
    if (raw) return;
    const node = current(prose.current!), sel = getSelection();
    if (!node || !sel?.rangeCount) return;
    if (e.key === "Backspace" && sel.isCollapsed && !sel.anchorOffset) {
      if (!node.textContent && (node.hasAttribute("data-bullet") || ["H2", "H3", "BLOCKQUOTE"].includes(node.tagName))) {
        e.preventDefault();
        const p = block();
        node.replaceWith(p);
        caret(p);
        sync();
        return;
      }
      if (node.previousElementSibling?.getAttribute("contenteditable") === "false" &&
        (!node.textContent || sel.anchorNode === node.firstChild)) {
        e.preventDefault();
        node.previousElementSibling.remove();
        sync();
        return;
      }
    }
    if (e.key === "Enter" && splitLine(node, sel.getRangeAt(0))) {
      e.preventDefault();
      sync();
    }
  }

  return <div hidden={hidden} onKeyDown={keys}
    onCompositionStart={() => { composing.current = true; setMenu(null); }}
    onCompositionEnd={() => {
      composing.current = false;
      if (raw) rawInput(md.current!);
      else richInput();
    }}
    onPaste={e => {
      if ((e.target as HTMLElement).closest(".code-input")) return;
      if (e.clipboardData.files.length) {
        e.preventDefault();
        image(e.clipboardData.files[0], current(prose.current!));
      } else if (!raw) {
        e.preventDefault();
        const text = e.clipboardData.getData("text/plain");
        if (text.includes("\n") || !simple(text)) replaceInSource(text);
        else if (text) document.execCommand("insertText", false, text);
      }
    }}
    onDragOver={e => { e.preventDefault(); e.currentTarget.classList.add("drag"); }}
    onDragLeave={e => e.currentTarget.classList.remove("drag")}
    onDrop={e => {
      e.preventDefault();
      e.currentTarget.classList.remove("drag");
      const file = e.dataTransfer.files[0];
      if (file) image(file, current(prose.current!, e.target as Node));
    }}>
    <div id="prose" role="textbox" aria-multiline="true" aria-label="文章正文" hidden={raw}
      contentEditable spellCheck={false} ref={prose} onInput={richInput} />
    <textarea id="markdown" ref={md} aria-label="Markdown 源码" hidden={!raw} spellCheck={false}
      value={body} onChange={e => rawInput(e.currentTarget)} />
    {!body && !raw && <div id="tips">输入 <kbd>/</kbd> 插入内容，选中文字设置格式，也可以直接拖入图片。</div>}
    {menu && <div className="pop" id={menu.slash ? "insert" : "formats"} ref={pop}
      aria-label={menu.slash ? "插入内容" : "文字格式"} onMouseDown={e => e.preventDefault()}>
      {menu.slash ? commands.map(([key, symbol, label], index) =>
        <button key={key} className={active === index ? "active" : ""} onClick={() => choose(key)}>
          <span>{symbol}</span>{label}
        </button>) : formats.map(([key, label, icon]) =>
        <button key={key} title={label} aria-label={label} onClick={() => format(key)}>{icon}</button>)}
    </div>}
    <input hidden type="file" ref={picker} accept="image/png,image/jpeg,image/webp"
      onChange={e => { const file = e.target.files?.[0]; if (file) insert.current?.(file); }} />
  </div>;
}
