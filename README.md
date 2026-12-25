# Ricyn 的个人小站

[访问小站](https://xfengling.me) · [小站搭建](https://xfengling.me/posts/building-ricyn)

我用这个博客记录学习笔记、分享作品，也留了一块地方给访客留言。登录后可以在首页直接写文章，边写边预览。草稿会自动保存，确认发布后访客才能看到更新。

## 本地运行

当前版本在 [site/](./site/)。准备好 Node.js 24 和 pnpm 10，在仓库根目录运行以下命令。

```sh
cd site
pnpm install --frozen-lockfile
pnpm dev
```

打开 [本地首页](http://127.0.0.1:3020)。首次启动会自动初始化 SQLite 数据库。在本机访问 [站长入口](http://127.0.0.1:3020/admin) 设置密码，登录后回到首页，点「写文章」即可新建草稿。

这次提交不包含小站的图片和音乐。缺少素材时仍可启动，部分图片和播放功能需要自行配置。素材路径、测试和部署步骤见 [运行说明](./site/README.md)。

## 代码结构

| 目录 | 用途 |
| --- | --- |
| `site/src/app` | 首页、文章、作品、留言板和站长后台 |
| `site/src/components` | 导航、播放器等共用组件 |
| `site/src/features` | 阅读器、编辑器和写作室 |
| `site/src/server` | 登录验证、文章发布、留言和数据访问 |
| `site/prisma` | 数据模型和本地数据库迁移 |

前后端使用 Next.js、React 和 TypeScript。线上部署在 Vercel，通过 Prisma 访问 Neon PostgreSQL。根目录的 `web/`、`server/` 和 `preview/` 保留了旧版代码，运行新版只需要 `site/`。
