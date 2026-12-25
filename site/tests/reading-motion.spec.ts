import { expect, test } from "@playwright/test";

test("点远处章节时目录只选中目标，手动阅读后恢复跟随", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/posts/orca-mobile");
  const outline = page.locator(".outline-nav");
  const current = outline.locator("[aria-current]");
  await expect(current).toHaveAttribute("href", "#section-1");
  await outline.evaluate(nav => {
    const selected = new Set<string>();
    new MutationObserver(() => {
      const id = nav.querySelector("[aria-current]")?.getAttribute("href");
      if (id) selected.add(id);
      nav.dataset.visited = [...selected].join(",");
    }).observe(nav, { subtree: true, attributeFilter: ["aria-current"] });
  });
  await outline.locator('a[href="#section-7"]').click();
  await expect(page.locator("#section-7")).toBeFocused();
  await expect.poll(() => page.locator("#section-7").evaluate(el => {
    const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
    return Math.abs(el.getBoundingClientRect().top - padding - parseFloat(getComputedStyle(el).scrollMarginTop));
  })).toBeLessThan(2);
  await expect(outline).toHaveAttribute("data-visited", "#section-7");
  await page.mouse.move(600, 400);
  const delta = await page.locator("#section-5").evaluate(el => el.getBoundingClientRect().top - 130);
  await page.mouse.wheel(0, delta);
  await expect(current).toHaveAttribute("href", "#section-5");
  await expect(page).toHaveURL(/\/posts\/orca-mobile$/);
});

test("目录滚动途中反向用滚轮时停在读者选择的位置", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/posts/orca-mobile");
  const last = page.locator(".outline-nav ol a").last();
  await last.click();
  await page.mouse.move(650, 400);
  await page.waitForFunction(() => scrollY > 200);
  await page.mouse.wheel(0, -160);
  await expect(page).toHaveURL(/\/posts\/orca-mobile$/);
  await expect(last).not.toHaveAttribute("aria-current", "location");
  // Sample through the remaining smooth-scroll frames to catch an unwanted restart.
  const drift = await page.evaluate(async () => {
    const stopped = scrollY;
    for (let i = 0; i < 12; i++) await new Promise(requestAnimationFrame);
    return scrollY - stopped;
  });
  expect(drift).toBeLessThanOrEqual(1);
});

test("大屏逐步下滑时 Orca 文章 12 节依次选中，文末不跳号", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/posts/orca-mobile");
  const links = page.locator(".outline-nav ol a");
  await expect(links).toHaveCount(12);
  const observed = await page.evaluate(async () => {
    const current = () => document.querySelector(".outline-nav [aria-current]")?.getAttribute("href");
    const selected = new Set([current()]);
    const limit = document.documentElement.scrollHeight - innerHeight;
    // 限制每步的像素距离，以免长文分段采样时越过短小节。
    const steps = Math.ceil(limit / 32);
    for (let step = 1; step <= steps; step++) {
      window.scrollTo({ top: limit * step / steps, behavior: "instant" });
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      selected.add(current());
    }
    return [...selected];
  });
  expect(observed).toEqual(await links.evaluateAll(items => items.map(item => item.getAttribute("href"))));
});
