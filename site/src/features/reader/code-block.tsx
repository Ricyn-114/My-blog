import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { toJsxRuntime } from "hast-util-to-jsx-runtime";
import { createHighlighterCore } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import { CopyCode } from "./copy-code";

function loadHighlighter() {
  return createHighlighterCore({
    engine: createJavaScriptRegexEngine(),
    themes: [import("shiki/themes/github-light.mjs"), import("shiki/themes/github-dark.mjs")],
    langs: [
      import("shiki/langs/java.mjs"), import("shiki/langs/javascript.mjs"),
      import("shiki/langs/typescript.mjs"), import("shiki/langs/css.mjs"),
      import("shiki/langs/html.mjs"), import("shiki/langs/json.mjs"),
      import("shiki/langs/sql.mjs"), import("shiki/langs/bash.mjs"),
      import("shiki/langs/powershell.mjs"),
    ],
  });
}

let engine: ReturnType<typeof loadHighlighter> | undefined;

export async function CodeBlock({ source, language }: { source: string; language: string }) {
  const highlighter = await (engine ??= loadHighlighter());
  const lang = language.toLowerCase();
  const known = highlighter.getLoadedLanguages().includes(lang);
  const code = known ? toJsxRuntime(highlighter.codeToHast(source, {
    lang, themes: { light: "github-light", dark: "github-dark" },
    colorReplacements: {
      "github-light": { "#6a737d": "#636578", "#d73a49": "#b12e4e", "#e36209": "#9b460c" },
      "github-dark": { "#6a737d": "#a1a6bc", "#f97583": "#ff92a0" },
    },
  }), { Fragment, jsx, jsxs }) : <pre tabIndex={0}><code>{source}</code></pre>;
  return <figure className="code-block">
    <figcaption>{known ? language : "纯文本"}<CopyCode source={source} /></figcaption>
    {code}
  </figure>;
}
