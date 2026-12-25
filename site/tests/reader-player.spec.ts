import { expect, test } from "@playwright/test";
import { tracks } from "../src/preview/content";

test.describe("阅读目录", () => {
  test.use({ reducedMotion: "reduce" });

  test("点击第04节后滚动到第02节，旧标题不残留强调", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/posts/orca-mobile");
    const links = page.locator(".outline-nav ol a");
    const target4 = page.locator("#section-4");
    const normalColor = await page.locator("#section-3").evaluate(el => getComputedStyle(el).color);

    await links.nth(3).click();
    await expect(links.nth(3)).toHaveAttribute("aria-current", "location");
    await expect(target4).toBeFocused();
    await expect(target4).toHaveCSS("color", normalColor);
    await expect(target4).toHaveCSS("outline-style", "none");

    await page.evaluate(() => {
      const heading = document.getElementById("section-2")!;
      window.scrollTo(0, heading.getBoundingClientRect().top + window.scrollY - 130);
    });
    await expect(links.nth(1)).toHaveAttribute("aria-current", "location");
    await expect(target4).toHaveCSS("color", normalColor);
    await expect(target4).toHaveCSS("outline-style", "none");
  });

  test("键盘跳转的标题保持焦点可见，继续滚动也不丢失", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/posts/orca-mobile");
    const links = page.locator(".outline-nav ol a");
    const target4 = page.locator("#section-4");

    await links.nth(3).focus();
    await page.keyboard.press("Enter");
    await expect(links.nth(3)).toHaveAttribute("aria-current", "location");
    await expect(target4).toBeFocused();
    await expect(target4).toHaveCSS("outline-style", "solid");
    const focusColor = await target4.evaluate(el => getComputedStyle(el).color);
    expect(focusColor).not.toBe(await page.locator("#section-3").evaluate(el => getComputedStyle(el).color));

    await page.evaluate(() => {
      const heading = document.getElementById("section-2")!;
      window.scrollTo(0, heading.getBoundingClientRect().top + window.scrollY - 130);
    });
    await expect(links.nth(1)).toHaveAttribute("aria-current", "location");
    await expect(target4).toBeFocused();
    await expect(target4).toHaveCSS("outline-style", "solid");
    await expect(target4).toHaveCSS("color", focusColor);
  });

  test("共享页底的显式选项优先，未选末节时到底只隐藏百分比", async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto("/posts/orca-mobile");
    const links = page.locator(".outline-nav ol a");
    await expect(links).toHaveCount(12);
    const progress = page.getByRole("progressbar", { name: "阅读进度" });
    const percent = page.locator(".outline-end span");

    await links.nth(9).click();
    await expect(links.nth(9)).toHaveAttribute("aria-current", "location");
    await expect(page.locator("#section-10")).toBeFocused();
    const position = await page.evaluate(() =>
      Math.round(100 * scrollY / (document.documentElement.scrollHeight - innerHeight)));
    await expect(progress).toHaveAttribute("aria-valuenow", String(position));
    expect(position).toBeLessThan(100);
    await expect(percent).toHaveText(position + "%");

    // 第 11 节和第 12 节共用页底，切换时进度不变，目录按实际点击更新。
    await links.nth(10).click();
    await expect(links.nth(10)).toHaveAttribute("aria-current", "location");
    await expect(page.locator("#section-11")).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight - scrollY)).toBeLessThan(2);
    await expect(progress).toHaveAttribute("aria-valuenow", "100");
    await expect(progress).toBeVisible();
    await expect(percent).toBeHidden();

    await links.last().click();
    await expect(links.last()).toHaveAttribute("aria-current", "location");
    await expect(page.locator("#section-12")).toBeFocused();
    await expect(progress).toHaveAttribute("aria-valuenow", "100");
    await expect(progress).toBeVisible();
    await expect(percent).toHaveText("100%");

    await page.goto("/posts/building-ricyn");
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(progress).toHaveAttribute("aria-valuenow", "100");
    await expect(progress).toBeVisible();
    await expect(percent).toHaveText("100%");
  });
});

test.describe("播放器", () => {
  test("失效音源报错后不自动重试或切歌，恢复后可再播", async ({ page }) => {
    test.skip(!tracks.length, "未配置音乐");
    const first = tracks[0];
    let attempts = 0;
    await page.route(first.src, async route => {
      attempts++;
      await route.abort();
    });
    await page.goto("/");
    const audio = page.locator("audio");
    await expect(audio).toHaveJSProperty("paused", true);
    await expect(audio).not.toHaveAttribute("src");

    await page.getByRole("button", { name: "打开歌单" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "播放音乐", exact: true }).click();
    await expect(dialog.getByRole("alert")).toContainText("暂时无法播放");
    await expect(dialog.locator(".now")).toContainText(first.title + "播放失败");
    await expect(dialog.locator('.track[aria-current="true"] .song-title')).toHaveText(first.title);
    await page.waitForTimeout(300);
    expect(attempts).toBe(1);
    await expect(audio).toHaveJSProperty("paused", true);

    await page.unroute(first.src);
    await dialog.getByRole("button", { name: "播放音乐", exact: true }).click();
    await expect(dialog.locator(".now")).toContainText(first.title + "正在播放");
    await expect(dialog.getByRole("alert")).toHaveCount(0);
    await expect.poll(() => audio.evaluate(el => (el as HTMLAudioElement).currentTime)).toBeGreaterThan(0.2);
  });

  test("曲目播完循环切歌，刷新后不自动播放", async ({ page }) => {
    test.skip(tracks.length < 2, "循环切歌需要两首音乐");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const audio = page.locator("audio");
    await page.getByRole("button", { name: "打开歌单" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "播放音乐", exact: true }).click();
    await expect(dialog.locator(".now")).toContainText(tracks[0].title + "正在播放");
    for (const next of [...tracks.slice(1), tracks[0]]) {
      await audio.evaluate(el => {
        const media = el as HTMLAudioElement;
        media.currentTime = media.duration - 0.2;
      });
      await expect(dialog.locator(".now")).toContainText(next.title + "正在播放");
      await expect(audio).toHaveAttribute("src", next.src);
      await expect(dialog.locator('.track[aria-current="true"] .song-title')).toHaveText(next.title);
    }

    await page.reload();
    await expect(audio).toHaveJSProperty("paused", true);
    await expect(audio).not.toHaveAttribute("src");
    await expect(page.getByRole("button", { name: "打开歌单" })).toHaveAttribute("aria-expanded", "false");
  });
});
