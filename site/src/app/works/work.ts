export type Work = {
  slug: string;
  title: string;
  status: string;
  summary: string;
  paragraphs: string[];
  preview?: { src: string; alt: string };
};

export const ricyn: Work = {
  slug: "ricyn",
  title: "Ricyn 个人小站 2.0",
  status: "开发中 · 本地预览",
  summary: "一个写随笔、展示作品，也能听歌的小站。",
  paragraphs: [
    "首页用一幅樱花插画迎接访客。往下翻，长文和只有一句话的随笔可以排在一起。",
    "点开歌单选一首曲子，再从作品页回到首页，音乐会接着播放。",
  ],
  preview: { src: "/local-preview/ricyn-work.webp", alt: "小站首页的樱花插画和近期文章" },
};
