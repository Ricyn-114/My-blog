import { expect, test, type Page } from "@playwright/test";
import { tracks } from "../src/preview/content";
import { expectFixedNav, expectHeaderHidden, expectHeaderShown, revealHeader } from "./navigation";

test.use({
  viewport: { width: 1668, height: 905 },
  launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] },
});

const firstRoundStories = [
  { slug: "orca-mobile", title: "Orca 手机远程连接", date: "2026-12-24", words: 1010, minutes: 4, category: "技术", tags: ["Orca", "SSH"] },
  { slug: "building-ricyn", title: "小站搭建", date: "2026-12-24", words: 510, minutes: 2, category: "建站", tags: ["Next.js", "Vercel"] },
];

function visibleDate(date: string) {
  const [year, month, day] = date.split("-");
  return new RegExp(`${year}[.\\-/]0?${Number(month)}[.\\-/]0?${Number(day)}`);
}

function wordCount(text: string) {
  return Number(text.match(/(\d+)\s*字/)?.[1]);
}

function readingMinutes(text: string) {
  return Number(text.match(/(\d+)\s*min\s+read/i)?.[1]);
}

async function expectCleanHero(page: Page) {
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toHaveCount(1);
  await expect(title).toHaveAccessibleName("ricyn");
  await expect(title).toHaveCSS("clip-path", "inset(50%)");
  await expect(page.locator(".hero")).not.toContainText(/欢迎来到我的小站|ricyn/);
  await expect(page.locator(".welcome, .greeting, [data-welcome]")).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem("ricyn:welcomed"))).toBeNull();
}

test("桌面首页首次进入和刷新后均无欢迎语，站名保留在导航和个人资料", async ({ page }) => {
  await page.goto("/");
  await expectCleanHero(page);
  await expect(page.locator("header .home-wordmark")).toHaveText("ricyn");
  await expect(page.locator("header .stamp,.hero .scroll")).toHaveCount(0);
  await expect(page.locator(".profile-name")).toHaveText("ricyn");
  await page.reload();
  await expectCleanHero(page);
});

for (const mode of ["减少动态", "锚点", "窄屏"]) {
  test(`首页在${mode}下无欢迎语`, async ({ page }) => {
    if (mode === "减少动态") await page.emulateMedia({ reducedMotion: "reduce" });
    if (mode === "窄屏") await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(mode === "锚点" ? "/#main" : "/");
    await expectCleanHero(page);
  });
}

test("桌面向下滚动隐藏导航，上滑、回顶和键盘聚焦后恢复", async ({ page }) => {
  await page.goto("/");
  // 首页的波浪观察器在导航滚动监听之后注册，等它首次回调再模拟滚动。
  await expect(page.locator(".hero .current")).toHaveAttribute("style", /animation-play-state:\s*running/);
  await expectHeaderShown(page);
  await expectFixedNav(page);

  await page.evaluate(() => window.scrollBy({ top: 40, behavior: "instant" }));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThanOrEqual(40);
  await expectHeaderHidden(page);
  await expectFixedNav(page);

  // 真实向上滚动 8px 后整条导航回到视口，再操作其中按钮。
  await page.evaluate(() => window.scrollBy({ top: -8, behavior: "instant" }));
  await expectHeaderShown(page);
  await expectFixedNav(page);
  await page.getByRole("button", { name: "切换深浅主题" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("html")).not.toHaveClass(/theme-change/);

  // 向下隐藏后回顶必须显示。
  await page.evaluate(() => window.scrollBy({ top: 40, behavior: "instant" }));
  await expectHeaderHidden(page);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expectHeaderShown(page);

  // 向下隐藏后用键盘进入导航，整条导航重新可见。
  await page.evaluate(() => window.scrollBy({ top: 80, behavior: "instant" }));
  await expectHeaderHidden(page);
  // 快捷操作紧跟导航，从第一项反向进入隐藏的导航。
  await page.getByRole("button", { name: "回到顶部" }).focus();
  await expectHeaderHidden(page);
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByLabel("切换深浅主题")).toBeFocused();
  await expectHeaderShown(page);
  await expectFixedNav(page);
});

test("桌面首页壁纸裁切、底部波浪、站名回顶、页脚版权与文章列表信息", async ({ page }) => {
  const sky = page.locator(".sky");
  for (const viewport of [{ width: 1440, height: 900 }, { width: 1280, height: 720 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/");

    await expect(sky).toBeVisible();
    const skyLayout = await sky.evaluate(el => {
      const rect = el.getBoundingClientRect();
      const before = getComputedStyle(el, "::before");
      const hero = el.closest(".hero")!;
      const shore = hero.querySelector(".shore")!.getBoundingClientRect();
      return {
        x: rect.x,
        width: rect.width,
        height: rect.height,
        clientWidth: document.documentElement.clientWidth,
        viewportHeight: window.innerHeight,
        backgroundSize: before.backgroundSize,
        backgroundPosition: before.backgroundPosition,
        heroBottom: hero.getBoundingClientRect().bottom,
        shoreTop: shore.top,
        shoreBottom: shore.bottom,
        shoreHeight: shore.height,
      };
    });
    // 插画横向铺满，取景偏上，保留人物头部。
    expect(skyLayout.backgroundSize).toBe("cover");
    const [positionX, positionY] = skyLayout.backgroundPosition.split(/\s+/);
    expect(positionX === "center" ? 50 : parseFloat(positionX)).toBe(50);
    expect(parseFloat(positionY)).toBeLessThan(50);
    // 视口右侧会被经典滚动条占位，壁纸宽度和居中都以实际内容宽度为准。
    expect(Math.abs(skyLayout.width - skyLayout.clientWidth)).toBeLessThanOrEqual(1);
    expect(Math.abs(skyLayout.x + skyLayout.width / 2 - skyLayout.clientWidth / 2)).toBeLessThanOrEqual(1);
    expect(Math.abs(skyLayout.height - skyLayout.viewportHeight * 0.72)).toBeLessThanOrEqual(1);
    expect(skyLayout.height).toBeLessThanOrEqual(skyLayout.viewportHeight + 1);
    // 波浪叠在壁纸底部，不再单独占用一段高度。
    expect(skyLayout.shoreHeight).toBeGreaterThanOrEqual(90);
    expect(skyLayout.shoreTop).toBeGreaterThanOrEqual(0);
    expect(Math.abs(skyLayout.shoreBottom - skyLayout.heroBottom)).toBeLessThanOrEqual(2);
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");

  const headerWordmark = page.locator("header .home-wordmark");
  await expect(headerWordmark).toBeVisible();
  await expect(headerWordmark).toHaveText("ricyn");
  await expect(headerWordmark).toHaveAttribute("href", "#main");
  await expect(headerWordmark.locator("*")).toHaveCount(0);
  const wordmarkFont = await headerWordmark.evaluate(el =>
    getComputedStyle(el).fontFamily.split(",")[0].trim().replace(/^['"]|['"]$/g, ""));
  expect(wordmarkFont).toBe("Segoe Script");

  const footer = page.locator("footer");
  await expect(footer).toBeVisible();
  await footer.scrollIntoViewIfNeeded();
  const now = new Date();
  const year = now.getFullYear();
  const copyright = `© ${year} ricyn`;
  const today = now.toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" });
  const day = (Date.parse(today) - Date.UTC(2026, 11, 24)) / 86_400_000 + 1;
  await expect(footer.locator("div")).toHaveText(copyright);
  await expect(footer.getByText("ricyn", { exact: true })).toHaveCSS("font-family", /Segoe Script/);
  await expect(footer.locator("p")).toHaveText(`建站第 ${day} 天 · 2 篇文章 · 1,520 字`);
  await expect(footer.locator("a")).toHaveCount(0);
  await expect(page.locator('a[href^="/admin"], a[href^="/write/"]')).toHaveCount(0);
  await expect(footer.locator(".sprig")).toHaveCount(0);
  await expect(footer.locator(":scope > svg")).toHaveCount(1);
  await expect(footer.locator(":scope > svg path")).toHaveCount(2);
  const footerLayout = await footer.evaluate((el, expected) => {
    const normalize = (text: string | null) => (text ?? "").replace(/\s+/g, " ").trim();
    const hosts = [el, ...el.querySelectorAll("*")].filter(node => normalize(node.textContent) === expected);
    const host = hosts.filter(node => !hosts.some(other => other !== node && node.contains(other)))[0] ?? el;
    const range = document.createRange();
    range.selectNodeContents(host);
    const rects = [...range.getClientRects()].filter(rect => rect.width > 0 && rect.height > 0);
    const bounds = range.getBoundingClientRect();
    const footerRect = el.getBoundingClientRect();
    const lines = rects.reduce<number[]>((centers, rect) => {
      const center = rect.top + rect.height / 2;
      if (!centers.some(existing => Math.abs(existing - center) < rect.height / 2)) centers.push(center);
      return centers;
    }, []);
    return {
      lineCount: lines.length,
      textCenter: bounds.left + bounds.width / 2,
      footerCenter: footerRect.left + footerRect.width / 2,
      viewportCenter: document.documentElement.clientWidth / 2,
    };
  }, copyright);
  expect(footerLayout.lineCount).toBe(1);
  expect(Math.abs(footerLayout.textCenter - footerLayout.footerCenter)).toBeLessThanOrEqual(2);
  expect(Math.abs(footerLayout.textCenter - footerLayout.viewportCenter)).toBeLessThanOrEqual(2);

  await revealHeader(page);
  await headerWordmark.click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

  const stories = page.locator(".story");
  await expect(stories).toHaveCount(firstRoundStories.length);
  const title = page.locator("#recent-title, #recent h2").first();
  await expect(title).toBeVisible();
  const titleBox = (await title.boundingBox())!;
  const storyBox = (await stories.first().boundingBox())!;
  expect(Math.abs(titleBox.x + titleBox.width / 2 - (storyBox.x + storyBox.width / 2))).toBeLessThan(2);
  await expect(page.getByText("全部文章")).toHaveCount(0);

  for (const [index, expected] of firstRoundStories.entries()) {
    const story = stories.nth(index);
    await expect(story.locator("h3")).toHaveText(expected.title);
    await expect(story.locator(`time[datetime="${expected.date}"]`)).toBeVisible();
    await expect(story).toContainText(visibleDate(expected.date));
    const text = await story.innerText();
    expect(wordCount(text)).toBe(expected.words);
    expect(readingMinutes(text)).toBe(expected.minutes);
    await expect(story).not.toContainText(/more\.\.\./i);
    await expect(story.locator(".story-more")).toHaveCount(0);

    const links = story.locator("a");
    await expect(links).toHaveCount(1);
    const link = links.first();
    await expect(link).toHaveAttribute("href", `/posts/${expected.slug}`);
    await story.scrollIntoViewIfNeeded();
    const storyRect = (await story.boundingBox())!;
    const linkRect = (await link.boundingBox())!;
    expect(Math.abs(linkRect.x - storyRect.x)).toBeLessThanOrEqual(2);
    expect(Math.abs(linkRect.width - storyRect.width)).toBeLessThanOrEqual(2);
    expect(Math.abs(linkRect.y - storyRect.y)).toBeLessThanOrEqual(2);
    expect(Math.abs(linkRect.height - storyRect.height)).toBeLessThanOrEqual(2);

    const tags = story.locator(".story-tags");
    await expect(tags).toBeVisible();
    await expect(story.locator(".story-category")).toHaveText(expected.category);
    await expect(tags.locator("li")).toHaveText(expected.tags);
  }

  for (const expected of firstRoundStories) {
    await page.goto(`/posts/${expected.slug}`);
    const banner = page.locator(".page-banner");
    await expect(banner.locator(`time[datetime="${expected.date}"]`)).toHaveText(visibleDate(expected.date));
    const text = await banner.innerText();
    expect(wordCount(text)).toBe(expected.words);
    expect(readingMinutes(text)).toBe(expected.minutes);
  }
});

test("桌面首页留言板、从文章页导航到 /#guestbook 与内页站名回首页", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");

  const guestbook = page.locator("#guestbook");
  await expect(guestbook).toBeVisible();
  await expect(guestbook.getByRole("heading", { name: "留言板", exact: true })).toHaveCount(1);
  await expect(guestbook.getByRole("heading", { name: "留言板", exact: true })).toBeVisible();

  const layout = await page.evaluate(() => {
    const stories = document.querySelectorAll(".story");
    const lastStory = stories[stories.length - 1];
    const section = document.querySelector("#guestbook");
    const footer = document.querySelector("footer");
    if (!lastStory || !section || !footer) return null;
    const rect = (el: Element) => {
      const r = el.getBoundingClientRect();
      return {
        top: r.top + scrollY,
        bottom: r.bottom + scrollY,
        center: r.left + r.width / 2,
      };
    };
    return { lastStory: rect(lastStory), guestbook: rect(section), footer: rect(footer) };
  });
  expect(layout).not.toBeNull();
  expect(layout!.lastStory.bottom).toBeLessThanOrEqual(layout!.guestbook.top + 1);
  expect(layout!.guestbook.bottom).toBeLessThanOrEqual(layout!.footer.top + 1);
  expect(Math.abs(layout!.guestbook.center - layout!.lastStory.center)).toBeLessThan(2);

  const form = guestbook.getByRole("form", { name: "发表留言" });
  await expect(form).toBeVisible();
  await expect(form.getByLabel("昵称")).toBeVisible();
  await expect(form.getByLabel("留言")).toBeVisible();
  await expect(form.getByRole("button", { name: "发送留言" })).toBeVisible();
  await expect(guestbook.getByRole("navigation", { name: "留言排序" })).toHaveCount(0);
  await expect(guestbook.getByRole("link", { name: /^(最新|最早)$/ })).toHaveCount(0);

  const messages = guestbook.getByRole("list", { name: "访客留言" });
  expect(await messages.count()).toBeLessThanOrEqual(1);
  if (await messages.count()) {
    const count = await messages.locator("li").count();
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThanOrEqual(3);
  }
  const viewAll = guestbook.getByRole("link", { name: "查看全部留言", exact: true });
  await expect(viewAll).toBeVisible();
  await expect(viewAll).toHaveAttribute("href", "/guestbook");

  await page.goto("/posts");
  const wordmark = page.locator(".home-wordmark");
  await expect(wordmark).toBeVisible();
  await expect(wordmark).toHaveAttribute("href", "/");
  await revealHeader(page);
  await page.locator(".main-nav").getByRole("link", { name: "留言板", exact: true }).click();
  await expect(page).toHaveURL(/\/#guestbook$/);
  await expect(guestbook.getByRole("heading", { name: "留言板", exact: true })).toBeInViewport();
  await expect(form).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".main-nav [aria-current]")).toHaveText("留言板");

  await page.goto("/posts");
  await page.locator(".home-wordmark").click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator(".hero")).toBeVisible();
});

test("桌面首页右下角快捷操作", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");

  const quick = page.getByRole("group", { name: "页面快捷操作" });
  await expect(quick).toBeVisible();
  const buttons = quick.getByRole("button");
  const expectNames = async (names: string[]) => {
    await expect(buttons).toHaveCount(names.length);
    for (const [index, name] of names.entries()) {
      await expect(buttons.nth(index)).toHaveAccessibleName(name);
    }
  };
  const expandedNames = ["回到顶部", "前往底部", "收起快捷操作"];
  await expectNames(expandedNames);
  await expect(page.getByRole("button", { name: "页面设置" })).toHaveCount(0);
  await expect(page.locator("#quick-settings")).toHaveCount(0);
  await expect(quick.getByRole("button", { name: "音乐试听" })).toHaveCount(0);

  const toggle = quick.locator("button[aria-expanded]");
  await expect(toggle).toHaveClass(/ring/);
  const ringProgress = () => toggle.evaluate(el => el.style.getPropertyValue("--progress").trim());

  const box = (await quick.boundingBox())!;
  const viewport = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    height: window.innerHeight,
  }));
  expect(box.x).toBeGreaterThan(viewport.width / 2);
  expect(box.y).toBeGreaterThan(viewport.height / 2);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1);

  await quick.getByRole("button", { name: "前往底部" }).click();
  await expect.poll(() => page.evaluate(() =>
    window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 1)).toBe(true);
  await expect(quick).toBeVisible();
  await expect.poll(ringProgress).toBe("1turn");
  await quick.getByRole("button", { name: "回到顶部" }).click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect.poll(ringProgress).toBe("0turn");
  await revealHeader(page);

  await quick.getByRole("button", { name: "收起快捷操作" }).click();
  await expect(quick.getByRole("button", { name: "展开快捷操作" })).toBeVisible();
  await expect(quick.getByRole("button", { name: "收起快捷操作" })).toHaveCount(0);
  await quick.getByRole("button", { name: "展开快捷操作" }).click();
  await expectNames(expandedNames);

  const playlistTrigger = page.locator("header").getByRole("button", { name: "打开歌单" });
  if (tracks.length) {
    await expect(playlistTrigger).toBeVisible();
    await playlistTrigger.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveCount(1);
    await expect(dialog.getByRole("heading", { name: "歌单" })).toBeVisible();
    await expect(dialog.getByLabel("关闭歌单")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  } else {
    await expect(playlistTrigger).toHaveCount(0);
  }

  await revealHeader(page);
  await page.locator(".main-nav").getByRole("link", { name: "文章", exact: true }).click();
  await expect(page).toHaveURL(/posts$/);
  await expect(quick).toBeHidden();
});

test("桌面箭头随主题切换，只有快划才出现一条短尾", async ({ page }) => {
  await page.goto("/");
  const trail = page.locator('div[class*="trail"][aria-hidden=true]');
  await expect(page.locator(".hero")).toHaveCSS("cursor", /pointer-arrow\.svg/);
  await expect(page.locator(".story h3").first()).toHaveCSS("cursor", "pointer");
  await expect(page.getByLabel("留言", { exact:true })).toHaveCSS("cursor", "text");
  await expect(trail).toHaveCSS("pointer-events", "none");
  await expect(trail.locator("*")).toHaveCount(0);
  await page.getByLabel("切换深浅主题").click();
  await expect(page.locator(".hero")).toHaveCSS("cursor", /pointer-arrow-light\.svg/);

  await page.mouse.move(1180, 800);
  await page.mouse.move(1190, 800, { steps:10 });
  await expect(trail).toHaveCSS("opacity", "0");
  await page.mouse.move(1400, 800, { steps:5 });
  const line = await trail.evaluate(el => {
    const r = el.getBoundingClientRect();
    return { width:r.width, right:r.right, height:r.height };
  });
  expect(line.right).toBeCloseTo(1400, 0);
  expect(line.width).toBeGreaterThan(0);
  expect(line.width).toBeLessThanOrEqual(26);
  expect(line.height).toBeLessThanOrEqual(2.1);
  await expect(trail).toHaveCSS("opacity", "0");
  await page.emulateMedia({ reducedMotion:"reduce" });
  await page.mouse.move(800, 300, { steps:5 });
  expect(await trail.evaluate(el => el.getAnimations().length)).toBe(0);
});

test("鼠标左击波纹出现后自动消失，减少动态时不出现", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("body")).toHaveClass(/pointer-effects.*desktop/);
  await page.evaluate(() => {
    document.body.dataset.ripple = "no";
    document.addEventListener("animationstart", event => {
      if (event.target instanceof Element && event.target.matches('body > span[class*="ripple"]'))
        document.body.dataset.ripple = "yes";
    });
  });
  const ripples = page.locator('body > span[class*="ripple"]');

  await page.mouse.click(280, 360);
  await expect(page.locator("body")).toHaveAttribute("data-ripple", "yes");
  await expect(ripples).toHaveCount(0);

  await page.evaluate(() => { document.body.dataset.ripple = "no"; });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.mouse.click(280, 360);
  await expect(page.locator("body")).toHaveAttribute("data-ripple", "no");
  await expect(ripples).toHaveCount(0);
});

test("切换主题或开关歌单时滚动条不挤动导航与文章区", async ({ page }) => {
  await page.goto("/");
  const positions = () => page.evaluate(() => [
    document.body.getBoundingClientRect().width, window.scrollY,
    ...Array.from(document.querySelectorAll(".main-nav, .theme-button, .music-open, .profile, .story"),
      el => el.getBoundingClientRect().left),
  ]);
  const listTop = await page.locator("#recent").evaluate(el => el.getBoundingClientRect().top + scrollY - 88);
  for (const y of [0, listTop]) {
    await page.evaluate(top => scrollTo({ top, behavior: "instant" }), y);
    await expect(page.locator("header")).toHaveClass(y ? "reading" : "");
    await expectFixedNav(page);
    await revealHeader(page, 12);
    await expect(page.locator("header")).toHaveClass(y ? "reading" : "");
    const before = await positions();
    await page.getByLabel("切换深浅主题").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", y ? "light" : "dark");
    await expect(page.locator("html")).not.toHaveClass(/theme-change/);
    expect(await positions()).toEqual(before);
    if (!tracks.length) continue;
    await page.getByLabel("打开歌单").click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(await positions()).toEqual(before);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(await positions()).toEqual(before);
  }
});
