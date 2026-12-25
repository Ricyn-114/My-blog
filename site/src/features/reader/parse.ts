import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeSanitize from "rehype-sanitize";
import type { Root, Element } from "hast";

const processor = unified().use(remarkParse).use(remarkGfm).use(remarkRehype).use(rehypeSanitize);

export function parseArticle(markdown: string) {
  return processor.runSync(processor.parse(markdown));
}

// Match the sanitized reader tree, including titled and reference-style images.
// Literal Markdown examples inside code fences must never grant access to an asset.
export function articleImages(markdown: string) {
  const ids = new Set<string>();
  function visit(node: Root | Element) {
    for (const child of node.children) {
      if (child.type !== "element") continue;
      if (child.tagName === "img") {
        const match = String(child.properties.src).match(/^\/media\/([a-z0-9]{20,36})(?:[?#].*)?$/);
        if (match) ids.add(match[1]);
      } else visit(child);
    }
  }
  visit(parseArticle(markdown));
  return ids;
}
