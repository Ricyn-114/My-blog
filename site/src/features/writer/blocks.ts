// Keep the source authoritative. Only a small, reversible subset can enter
// contentEditable. Tables, links and tight lists stay in Markdown.
const picture = /^!\[([^\]\n]*)\]\((\/media\/[a-z0-9]{20,36})\)$/;
const inline = /(\*\*|~~|`|\*)([^\n]+?)\1/g;
const marks: Record<string, string> = { "**": "strong", "*": "em", "~~": "s", "`": "code" };
const prefixes: Record<string, string> = { H2: "## ", H3: "### ", BLOCKQUOTE: "> " };
const tags: Record<string, string> = { "##": "h2", "###": "h3", ">": "blockquote", "-": "p" };

const fence = /^```([a-zA-Z0-9_+#.-]*)\n([\s\S]*)\n```$/;
function parts(body: string) {
  const lines = body.split("\n\n");
  const result: string[] = [];
  for (let i=0; i<lines.length; i++) {
    let part = lines[i];
    if (part.startsWith("```")) {
      while (!part.endsWith("\n```") && i+1<lines.length) part += "\n\n" + lines[++i];
    }
    result.push(part);
  }
  return result;
}

export function simple(body: string) {
  return parts(body).every(line =>
    (fence.test(line) && !/^\s*```/m.test(line.slice(line.indexOf("\n")+1,-4))) ||
    picture.test(line) || line === "---" ||
    (!/[\r\n\t<>|[\\]/.test(line) && !/^(?: {2,}|#{4,}|# |\d+[.)] |[+*] |```|~~~)/.test(line)));
}

export function block(line = "") {
  const code = fence.exec(line);
  if (code) {
    const wrapper = document.createElement("div");
    wrapper.className = "code-input";
    wrapper.contentEditable = "false";
    const language = document.createElement("input");
    language.value = code[1];
    language.placeholder = "语言（如 java）";
    language.setAttribute("aria-label","代码语言");
    language.maxLength = 32;
    language.oninput = () => { language.value=language.value.replace(/[^a-zA-Z0-9_+#.-]/g,""); };
    const field = document.createElement("textarea");
    field.spellcheck = false;
    field.value = code[2];
    field.placeholder = "在这里输入或粘贴代码";
    field.setAttribute("aria-label","代码内容");
    field.rows = 2;
    const hint = document.createElement("span");
    hint.textContent = "Ctrl + Enter 继续正文";
    wrapper.append(language,hint,field);
    return wrapper;
  }
  if (line === "---") {
    const hr = document.createElement("hr");
    hr.contentEditable = "false";
    return hr;
  }
  const img = line.match(picture);
  if (img) {
    const figure = document.createElement("figure");
    const image = document.createElement("img");
    image.alt = img[1];
    image.src = img[2];
    figure.contentEditable = "false";
    figure.append(image);
    return figure;
  }
  const prefix = line.match(/^(###|##|>|-) /);
  const node = document.createElement(prefix ? tags[prefix[1]] : "p");
  if (prefix?.[1] === "-") node.dataset.bullet = "";
  const text = line.slice(prefix?.[0].length ?? 0);
  let start = 0;
  for (const match of text.matchAll(inline)) {
    const span = document.createElement(marks[match[1]]);
    span.textContent = match[2];
    node.append(text.slice(start, match.index), span);
    start = match.index + match[0].length;
  }
  if (start < text.length) node.append(text.slice(start));
  if (!text) node.append(document.createElement("br"));
  return node;
}

function serialize(node: Node): string {
  if (!(node instanceof HTMLElement)) return node.textContent ?? "";
  if (node.classList.contains("code-input")) {
    const text=node.querySelector("textarea")!.value;
    const border="`".repeat(Math.max(3,...Array.from(text.matchAll(/`{3,}/g),m=>m[0].length+1)));
    return border+node.querySelector("input")!.value+"\n"+text+"\n"+border;
  }
  if (node instanceof HTMLImageElement) return "![" + node.alt + "](" + node.getAttribute("src") + ")";
  if (node.tagName === "HR") return "---";
  if (node.tagName === "BR") return node.nextSibling ? "\n" : "";
  const content = Array.from(node.childNodes, serialize).join("");
  const marker: Record<string, string> = {
    B: "**", STRONG: "**", EM: "*", I: "*", S: "~~", STRIKE: "~~", DEL: "~~", CODE: "`",
  };
  const mark = marker[node.tagName];
  if (mark && content) return mark + content + mark;
  return (node.hasAttribute("data-bullet") ? "- " : prefixes[node.tagName] ?? "") + content;
}

export function markdown(root: HTMLElement) {
  return Array.from(root.childNodes, serialize).join("\n\n");
}

export function render(root: HTMLElement, body: string) {
  const nodes = parts(body).map(block);
  root.replaceChildren(...nodes);
  if (markdown(root) !== body) return false;
  if (root.lastElementChild?.getAttribute("contenteditable") === "false") root.append(block());
  return true;
}

export function current(root: HTMLElement, node: Node | null = window.getSelection()?.anchorNode ?? null) {
  if (!node || !root.contains(node)) return null;
  if (node === root) return root.lastElementChild as HTMLElement | null;
  while (node && node.parentNode !== root) node = node.parentNode;
  return node instanceof HTMLElement ? node : null;
}

export function caret(node: HTMLElement, end = true) {
  const range = document.createRange();
  range.selectNodeContents(node);
  range.collapse(!end);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
  node.closest<HTMLElement>('[contenteditable="true"]')?.focus({ preventScroll: true });
}

export function splitLine(node: HTMLElement, range: Range) {
  if (!node.contains(range.commonAncestorContainer)) return false;
  const bullet = node.hasAttribute("data-bullet");
  if (!node.textContent && (bullet || node.tagName === "BLOCKQUOTE")) {
    const p = block();
    node.replaceWith(p);
    caret(p);
    return true;
  }
  range.deleteContents();
  range.setEnd(node, node.childNodes.length);
  const rest = range.extractContents();
  const next = block(bullet ? "- " : "");
  if (rest.textContent) next.replaceChildren(rest);
  if (!node.textContent) node.replaceChildren(document.createElement("br"));
  node.after(next);
  if (node.tagName === "P" && !node.hasAttribute("data-bullet") && !node.children.length &&
      node.textContent && /(\*\*|~~|`|\*)/.test(node.textContent)) {
    const formatted = block(node.textContent);
    if (formatted.tagName === "P" && serialize(formatted) === node.textContent) node.replaceWith(formatted);
  }
  caret(next, false);
  if (next.getBoundingClientRect().bottom > innerHeight - 48) next.scrollIntoView({ block: "center" });
  return true;
}

// Mirror the textarea's wrapping to place source menus and jump to headings.
export function sourceRect(input: HTMLTextAreaElement, index: number) {
  const mirror = document.createElement("div");
  const style = getComputedStyle(input);
  const bounds = input.getBoundingClientRect();
  Object.assign(mirror.style, {
    position: "fixed", visibility: "hidden", whiteSpace: "pre-wrap", overflowWrap: "anywhere",
    left: bounds.left + "px", top: bounds.top - input.scrollTop + "px",
    width: input.clientWidth + "px", font: style.font, lineHeight: style.lineHeight,
    padding: style.padding, tabSize: style.tabSize, boxSizing: "border-box",
  });
  const marker = document.createElement("span");
  marker.textContent = "\u200b";
  mirror.append(input.value.slice(0, index), marker, input.value.slice(index));
  document.body.append(mirror);
  const rect = marker.getBoundingClientRect();
  mirror.remove();
  return rect;
}
