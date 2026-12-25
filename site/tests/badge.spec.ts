import { test, expect } from "@playwright/test";
import { revealHeader } from "./navigation";

test("资料侧栏展示圆头像与外链，桌面不遮挡文章列表", async ({ page }) => {
  await page.setViewportSize({width:1000, height:800});
  await page.goto("/#recent");
  const profile = page.locator(".profile");
  await expect(profile).toBeVisible();
  await expect(page.locator(".badge-rig,.badge-grip")).toHaveCount(0);
  await expect(profile.locator(".profile-name")).toHaveText("ricyn");
  await expect(profile.locator(".portrait")).toBeVisible();
  await expect(profile.locator(".portrait")).toHaveAttribute("href", "/about");
  await expect(profile.locator(".social a")).toHaveCount(2);
  await expect(profile.getByLabel("GitHub 个人主页")).toHaveAttribute("href", "https://github.com/Ricyn-114");
  await expect(profile.getByLabel("哔哩哔哩个人空间")).toHaveAttribute("href", "https://space.bilibili.com/1122179732");
  for (const width of [1000, 1440]) {
    await page.setViewportSize({width, height:800});
    const sidebar = (await profile.boundingBox())!;
    const story = (await page.locator(".story").first().boundingBox())!;
    expect(sidebar.x + sidebar.width).toBeLessThanOrEqual(story.x);
  }
});

test("切换主题后立即打开文章，横幅标题移入，下一篇仍可访问", async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.addInitScript(() => {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function(frames, options) {
      if (this.matches(".page-banner h1") && Array.isArray(frames)) {
        this.setAttribute("data-entry-test", String(frames[0].transform));
      }
      return animate.call(this, frames, options);
    };
  });
  await page.goto("/#recent");
  await expect(page.locator(".tide")).toHaveCount(3);
  await expect(page.locator("header")).toHaveClass("reading");
  await revealHeader(page);
  await page.getByLabel("切换深浅主题").click();
  await page.locator(".story a").first().click();
  const heading = page.locator(".page-banner h1");
  await expect(heading).toHaveAttribute("data-entry-test",/translate\(.+scale/);
  await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
  await expect(page.locator(".theme-change,.reader .cover")).toHaveCount(0);
  await page.getByRole("link",{name:/下一篇/}).click();
  await expect(page).toHaveURL(/posts\/building-ricyn$/);
  await page.getByText("返回文章列表").click();
  await expect(page).toHaveURL(/posts$/);
});

test("减少动态效果时关闭波浪与云雾动画，保留资料侧栏", async ({ page }) => {
  await page.emulateMedia({ reducedMotion:"reduce" });
  await page.goto("/");
  await expect(page.locator(".tide").first()).toHaveCSS("animation-name","none");
  await expect(page.locator(".profile")).toBeVisible();
  await page.getByLabel("切换深浅主题").press("Enter");
  await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
  await expect(page.locator(".theme-change")).toHaveCount(0);
  await expect(page.locator(".social a").first()).toBeVisible();
});

test("资料栏只有文章数可跳到归档，数字与归档篇数一致", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/posts");
  await expect(page.locator(".profile")).toHaveCount(0);
  const articleCount = await page.locator(".archive .story").count();
  expect(articleCount).toBeGreaterThan(0);

  const pages = ["/", "/about", "/guestbook"];
  for (const [index, path] of pages.entries()) {
    await page.goto(path);
    const profile = page.locator(".profile");
    await expect(profile).toBeVisible();
    const stats = profile.locator(".profile-stats");
    await expect(stats.locator("a")).toHaveCount(1);

    const articleStat = stats.locator("div").filter({ has: page.locator("dt", { hasText: /^文章$/ }) });
    await expect(articleStat).toHaveCount(1);
    const articleLink = articleStat.locator("a");
    await expect(articleLink).toHaveAttribute("href", "/posts");
    await expect(articleLink).toHaveText(String(articleCount));

    for (const label of ["分类", "标签"]) {
      const stat = stats.locator("div").filter({ has: page.locator("dt", { hasText: new RegExp(`^${label}$`) }) });
      await expect(stat).toHaveCount(1);
      await expect(stat.locator("dd")).toHaveText(/^\d+$/);
      await expect(stat.locator("a")).toHaveCount(0);
    }

    if (index === 0) await articleLink.click();
    else if (index === 1) {
      // 文字区域由链接的整块热区覆盖，用真实指针点击其可见中心。
      const label = articleStat.locator("dt");
      await label.scrollIntoViewIfNeeded();
      const box = (await label.boundingBox())!;
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    } else {
      await articleLink.focus();
      await page.keyboard.press("Enter");
    }
    await expect(page).toHaveURL(/\/posts$/);
    await expect(page.locator(".profile")).toHaveCount(0);
  }
});
