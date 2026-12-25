import { expect, test } from "@playwright/test";
import { revealHeader } from "./navigation";

test.use({ reducedMotion: "reduce" });

test("归档首篇可进入 Orca 原文，目录、两种代码高亮和表格完整", async ({ page }) => {
  await page.goto("/posts");
  const first = page.locator(".archive .story a").first();
  await expect(first).toHaveAccessibleName("Orca 手机远程连接");
  await expect(first.locator("time[datetime='2026-12-24']")).toHaveText("12.24");
  await expect(first.locator(".meta span")).toHaveText(["技术", "1010 字"]);
  await first.click();
  await expect(page).toHaveURL(/\/posts\/orca-mobile$/);
  await expect(page.locator(".page-banner h1")).toHaveText("Orca 手机远程连接");
  await expect(page.locator(".sample-notice")).toHaveCount(0);
  const headings = page.locator(".prose :is(h2,h3)");
  await expect(headings).toHaveCount(12);
  await expect(headings.first()).toHaveText("为什么中转");
  await expect(headings.last()).toHaveText("测完收尾");
  await expect(page.locator(".outline-nav ol a")).toHaveText(await headings.allTextContents());
  await expect(page.locator(".outline-nav .subchapter")).toHaveCount(6);

  const blocks = page.locator(".prose .code-block");
  await expect(blocks.locator("figcaption")).toHaveText([
    /^powershell/i, /^bash/i, /^bash/i, /^bash/i, /^powershell/i,
  ]);
  for (const block of await blocks.all()) {
    await expect(block.locator("pre.shiki code .line span").first()).toBeVisible();
  }
  const table = page.getByRole("table");
  await expect(table).toBeVisible();
  await expect(table.getByRole("columnheader")).toHaveText(["项目", "怎么填"]);
  await expect(table.locator("tbody tr td:first-child")).toHaveText(["协议", "端口", "来源", "策略"]);
});

test("按年归档可进入建站文章，目录跟读，首尾文章双向跳转", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/posts");
  await expect(page.locator(".archive h2")).toHaveText(["2026"]);
  const articles = page.locator(".archive .story a");
  await expect(articles).toHaveCount(2);
  await expect(articles.first()).toHaveAttribute("href", "/posts/orca-mobile");
  await expect(articles.last()).toHaveAttribute("href", "/posts/building-ricyn");
  await page.locator('a[href="/posts/building-ricyn"]').click();
  const outline = page.getByRole("navigation", { name: "文章目录" });
  const current = outline.locator('[aria-current="location"]');
  const headings = page.locator(".prose :is(h2,h3)");
  await expect(headings.first()).toBeVisible();
  await expect(outline.getByText("文章目录")).toHaveCount(0);
  await expect(outline.locator("ol a")).toHaveText(await headings.allTextContents());
  await expect(outline.locator("ol")).toHaveCSS("list-style-type", "none");
  await expect(outline.locator(".subchapter")).toHaveText(await page.locator(".prose h3").allTextContents());
  const reader = (await page.locator(".reader").boundingBox())!;
  expect((await outline.boundingBox())!.x).toBeGreaterThan(reader.x + reader.width);
  expect(reader.width).toBeCloseTo(760, 0);
  expect(Math.abs(reader.x + reader.width / 2 - 660)).toBeLessThan(12);
  await expect(page.locator(".profile,.cover")).toHaveCount(0);
  await headings.first().evaluate(el => el.scrollIntoView());
  const top = (await outline.boundingBox())!.y;
  await headings.last().evaluate(el => el.scrollIntoView());
  await expect(current).toContainText("最后部署到了 Vercel");
  expect((await outline.boundingBox())!.y).toBeCloseTo(top, 0);
  const credit = page.locator(".prose a");
  await expect(credit).toHaveCount(1);
  await expect(credit).toHaveText("余弦の博客");
  await expect(credit).toHaveAttribute("href", "https://blog.cosine.ren/");
  await expect(page.locator(".prose > :last-child")).toContainText("余弦の博客");
  await expect(page.locator(".sample-notice")).toHaveCount(0);
  const previous = page.getByRole("link", { name: /上一篇/ });
  const next = page.getByRole("link", { name: /下一篇/ });
  await expect(next).toHaveCount(0);
  await previous.click();
  await expect(page).toHaveURL(/posts\/orca-mobile$/);
  await expect(page.locator(".page-banner h1")).toContainText("Orca 手机远程连接");
  await expect(previous).toHaveCount(0);
  await expect(page.locator(".prose")).toBeInViewport();
  await next.click();
  await expect(page).toHaveURL(/posts\/building-ricyn$/);
  await expect(page.locator(".page-banner h1")).toContainText("小站搭建");
});

test("窗口变矮后仍可看清当前小节，滚回开头时目录跟随", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/posts/orca-mobile");
  const current = page.locator(".outline-nav ol a[aria-current]");
  await page.locator('.outline-nav a[href="#section-7"]').click();
  await page.setViewportSize({ width: 1440, height: 500 });
  await expect(current).toHaveAttribute("href", "#section-7");
  await expect(current).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(current).toHaveAttribute("href", "#section-1");
  await expect(current).toBeInViewport({ ratio: 1 });
});

test("大屏下多节共享页底时，仍然标记实际选中的目录项", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/posts/orca-mobile");
  const links = page.locator(".outline-nav ol a");
  for (const index of [11, 10, 9, 11, 0]) {
    const link = links.nth(index);
    await link.press("Enter");
    await expect(link).toHaveAttribute("aria-current", "location");
    const target = page.locator((await link.getAttribute("href"))!);
    await expect(target).toBeFocused();
    await expect(target).toHaveCSS("outline-style", "solid");
    await expect(target).toBeInViewport({ ratio: 1 });
    expect((await target.boundingBox())!.y).toBeGreaterThan(94);
    if (index >= 10) {
      expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight - scrollY)).toBeLessThan(2);
    }
  }
});

test("从目录跳转后跨页，浏览器后退能还原正文和阅读位置", async ({ page }) => {
  await page.goto("/posts/orca-mobile");
  await page.locator('.outline-nav a[href="#section-5"]').click();
  await expect(page).toHaveURL(/orca-mobile#section-5$/);
  await page.mouse.move(800, 400);
  await page.mouse.wheel(0, 480);
  await expect(page).toHaveURL(/posts\/orca-mobile$/);
  const y = await page.evaluate(() => scrollY);
  const active = await page.locator(".outline-nav a[aria-current]").getAttribute("href");
  await page.getByText("返回文章列表").click();
  await expect(page.locator(".archive")).toBeVisible();
  await page.goBack();
  await expect(page.locator(".page-banner h1")).toContainText("Orca 手机远程连接");
  await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(y, 0);
  await expect(page.locator(".outline-nav a[aria-current]")).toHaveAttribute("href", active!);
});

test("直接打开小节、切换主题和复制代码保留原文", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (value: string) => { document.body.dataset.copied = value; } },
    });
  });
  await page.goto("/posts/building-ricyn#section-3");
  await expect(page.locator('.outline-nav a[aria-current]')).toContainText("给自己做了个编辑器");
  await expect(page.locator(".prose :target")).toBeInViewport();
  const code = page.locator(".code-block").last();
  const source = await code.locator("code").textContent();
  expect(source).toContain("\n\n");
  const colors = () => code.locator(".line span").evaluateAll(items =>
    [...new Set(items.map(item => getComputedStyle(item).color))]);
  const light = await colors();
  expect(light.length).toBeGreaterThanOrEqual(4);
  await revealHeader(page);
  await page.getByLabel("切换深浅主题").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await colors()).not.toEqual(light);
  await code.getByRole("button", { name: "复制代码" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-copied", source!);
  await expect(code.getByRole("button", { name: "已复制" })).toBeVisible();
});

test("窄屏长文首屏露出正文，目录可收展并跳转", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/posts/orca-mobile");
  const chapters = page.locator(".outline-nav ol");
  await expect(chapters).toBeHidden();
  await expect(page.locator(".prose p").first()).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", {name: "展开目录"}).click();
  await expect(chapters).toBeVisible();
  await page.getByRole("button", {name: "收起目录"}).click();
  await expect(chapters).toBeHidden();
  await page.getByRole("button", {name: "展开目录"}).click();
  await chapters.locator('a[href="#section-5"]').click();
  await expect(page.locator(".prose #section-5")).toBeInViewport({ ratio: 1 });
});

