// 仅用于本地看稿，排版示例单独标记。
export type PreviewPost = {
  isSample?: boolean;
  slug: string;
  title: string;
  date: string;
  words: number;
  category?: string;
  tags?: string[];
  cover?: string;
  summary?: string;
  excerpt?: string;
};

export const posts: PreviewPost[] = [
  {
    slug: "orca-mobile", title: "Orca 手机远程连接", date: "2026-12-24",
    category: "技术", tags: ["Orca", "SSH"], words: 1010, cover: "window",
    summary: "下面用 Windows 电脑 + 安卓手机 + Ubuntu 云服务器做一次 10 分钟的试连。",
  },
  {
    slug: "building-ricyn", title: "小站搭建", date: "2026-12-24",
    category: "建站", tags: ["Next.js", "Vercel"], words: 510, cover: "garden",
    summary: "起初发篇文章得把网站重新部署一遍。后来给自己做了个编辑器，登录后就能在小站里写了。",
  },
];

export const tracks: { title: string; src: string; duration: number }[] = [
  { title: "ツギハギスタッカート", src: "/local-preview/tsugihagi-staccato.mp3", duration: 250.359728 },
  { title: "花降らし", src: "/local-preview/hanafurashi.mp3", duration: 294.883265 },
  { title: "ΛZALEA", src: "/local-preview/azalea.mp3", duration: 156.247075 },
  { title: "Ring", src: "/local-preview/ring.mp3", duration: 151.338667 },
  { title: "Message", src: "/local-preview/message.mp3", duration: 168 },
  { title: "Particle Arts", src: "/local-preview/particle-arts.mp3", duration: 234.024036 },
];
