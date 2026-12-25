import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { parseArticle } from "./parse";
import { toJsxRuntime } from "hast-util-to-jsx-runtime";
import { toString } from "hast-util-to-string";
import { CodeBlock } from "./code-block";

export type Chapter = { id: string; title: string; number?: number };

export function renderPost(markdown: string) {
  const tree = parseArticle(markdown);
  const chapters: Chapter[] = [];
  let section = 0;
  // Only top-level sections belong in the outline, not headings inside quotations.
  for (const node of tree.children) {
    if (node.type !== "element") continue;
    if (node.tagName === "h1") node.tagName = "h2";
    if (node.tagName !== "h2" && node.tagName !== "h3") continue;
    const title = toString(node).trim();
    if (!title) continue;
    const id = `section-${chapters.length + 1}`;
    node.properties.id = id;
    node.properties.tabIndex = -1;
    chapters.push({ id, title, number: node.tagName === "h2" || !section ? ++section : undefined });
  }

  const content = toJsxRuntime(tree, {
    Fragment, jsx, jsxs, passNode: true,
    components: {
      table: ({ children }) => <div className="table-scroll" tabIndex={0} role="region" aria-label="表格">
        <table>{children}</table>
      </div>,
      pre: ({ node, children }) => {
        const code = node?.children[0];
        if (code?.type !== "element" || code.tagName !== "code") return <pre>{children}</pre>;
        const language = /language-([\w+-]+)/.exec(String(code.properties.className))?.[1] ?? "text";
        // remark-rehype appends one newline to the fenced source.
        return <CodeBlock source={toString(code).replace(/\n$/, "")} language={language} />;
      },
    },
  });
  return { chapters, content };
}
