import { expect, test, type Page } from "@playwright/test";

test.use({ reducedMotion: "reduce" });

const pages = [
  { path: "/posts", title: "全部文章" },
  { path: "/posts/building-ricyn", title: "小站搭建", date: "2026-12-24", words: 510, minutes: 2 },
  { path: "/posts/orca-mobile", title: "Orca 手机远程连接", date: "2026-12-24", words: 1010, minutes: 4 },
  { path: "/works", title: "作品" },
  { path: "/works/ricyn", title: "Ricyn 个人小站 2.0" },
  { path: "/about", title: "关于我" },
  { path: "/guestbook", title: "留言板" },
];

async function expectBannerHeading(page: Page, title: string) {
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1, name: title, exact: true })).toHaveCount(1);
  await expect(page.getByRole("heading", { name: title, exact: true })).toHaveCount(1);
  const banner = page.locator(".page-banner");
  await expect(banner).toHaveCount(1);
  await expect(banner).toBeVisible();
  const shore = banner.locator(".shore");
  await expect(shore).toHaveCount(1);
  await expect(shore).toBeVisible();
  await expect(shore.locator(".tide")).toHaveCount(3);
  await expect(banner.locator("h1")).toHaveText(title);
  const box = await banner.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeGreaterThan(600);
  expect(box!.height).toBeGreaterThan(120);
  const offset = await banner.locator("h1").evaluate(el => {
    const bannerEl = el.closest(".page-banner");
    if (!bannerEl) return Infinity;
    const center = (rect: DOMRect) => (rect.left + rect.right) / 2;
    const bannerCenter = center(bannerEl.getBoundingClientRect());
    const range = document.createRange();
    range.selectNodeContents(el);
    const lines = [...range.getClientRects()].filter(rect => rect.width > 0 && rect.height > 0);
    if (!lines.length) return Infinity;
    return Math.max(...[el.getBoundingClientRect(), ...lines].map(rect => Math.abs(center(rect) - bannerCenter)));
  });
  expect(offset).toBeLessThan(3);
}

test("内页横幅标题唯一居中，文章元信息与阅读时长正确", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const item of pages) {
    await page.goto(item.path);
    await expectBannerHeading(page, item.title);
    if (item.date) {
      const banner = page.locator(".page-banner");
      const [year, month, day] = item.date.split("-");
      const time = banner.locator(`time[datetime="${item.date}"]`);
      await expect(time).toHaveCount(1);
      await expect(time).toBeVisible();
      await expect(time).toHaveText(new RegExp(`^${year}[.\\-/]0?${Number(month)}[.\\-/]0?${Number(day)}$`));
      await expect(banner).toContainText(new RegExp(`(?:^|\\D)${item.words}\\s*字`));
      await expect(banner).toContainText(new RegExp(`\\b${item.minutes}\\s+min\\s+read\\b`));
    }
  }
});

test("已移除的示例文章返回 404", async ({ page }) => {
  const response = await page.goto("/posts/note");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: "404" })).toBeVisible();
  await expect(page.getByRole("link", { name: "回到首页", exact: true })).toHaveAttribute("href", "/");
});

test("首页页脚按北京日期和公开文章统计，减少动态时波浪静止", async ({ page }) => {
  await page.goto("/");
  const footer = page.locator(".home footer");
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" });
  const day = (Date.parse(today) - Date.parse("2026-12-24")) / 86_400_000 + 1;
  await expect(footer).toContainText(`建站第 ${day} 天 · 2 篇文章 · 1,520 字`);
  await expect(footer.locator(":scope > svg path")).toHaveCount(2);
  expect(await footer.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
});

test("留言板标题唯一，留言展示昵称并可见留言表单", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/guestbook");
  await expectBannerHeading(page, "留言板");
  await expect(page.locator(".page-banner")).toHaveCount(1);

  const form = page.getByRole("form", { name: "发表留言" });
  await expect(form).toBeVisible();
  const message = form.getByLabel("留言");
  await expect(message).toBeVisible();
  await expect(form.getByLabel("昵称")).toBeVisible();
  await expect(form.getByRole("button", { name: "发送留言" })).toBeVisible();

  await expect(form.getByText("0 / 500", { exact: true })).toBeVisible();
  await message.fill("今天天气真好");
  await expect(form.getByText("6 / 500", { exact: true })).toBeVisible();

  const emojiToggle = page.getByRole("button", { name: "表情", exact: true });
  const emojiGroup = page.getByRole("group", { name: "常用表情" });
  await emojiToggle.click();
  await expect(emojiGroup).toBeVisible();
  const emojiButtons = emojiGroup.getByRole("button");
  expect(await emojiButtons.count()).toBeGreaterThan(0);
  await emojiToggle.click();
  await expect(emojiGroup).toBeHidden();
  await emojiToggle.click();
  await expect(emojiGroup).toBeVisible();
  await emojiButtons.first().click();
  await expect(message).not.toHaveValue("今天天气真好");
  if (await emojiGroup.isVisible()) await emojiToggle.click();
  await expect(emojiGroup).toBeHidden();

  await expect(page.getByRole("link", { name: "最新", exact: true })).toHaveAttribute("aria-current", "true");
  await page.getByRole("link", { name: "最早", exact: true }).click();
  await expect(page).toHaveURL(/\/guestbook\?order=oldest$/);
  await expect(page.getByRole("link", { name: "最早", exact: true })).toHaveAttribute("aria-current", "true");
  await page.getByRole("link", { name: "最新", exact: true }).click();
  await expect(page).toHaveURL(/\/guestbook$/);
  await expect(page.getByRole("link", { name: "最新", exact: true })).toHaveAttribute("aria-current", "true");

  const list = page.getByRole("list", { name: "访客留言" });
  if (await list.count()) {
    const items = list.locator("li");
    expect(await items.count()).toBeGreaterThan(0);
    for (const item of await items.all()) {
      const nickname = item.locator("strong").first();
      await expect(nickname).toBeVisible();
      expect((await nickname.innerText()).trim()).not.toBe("");
    }
  } else {
    await expect(page.getByText("暂无留言", { exact: true })).toBeVisible();
  }
});

test("首页留言板可填写昵称和留言，在光标处插入表情并用 Escape 收起", async ({ page }) => {
  await page.goto("/#guestbook");
  const form = page.locator("#guestbook").getByRole("form", { name: "发表留言" });
  const nickname = form.getByLabel("昵称");
  const message = form.getByLabel("留言");
  await nickname.fill("访客测试");
  await message.fill("今天天气真好");
  await message.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(2, 2));
  const toggle = form.getByRole("button", { name: "表情", exact: true });
  const picker = form.getByRole("group", { name: "常用表情" });
  await toggle.click();
  await expect(picker).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await picker.getByRole("button").first().click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(message).toHaveValue("今天🙂天气真好");
  await toggle.click();
  await expect(picker).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(picker).toBeHidden();
  await expect(toggle).toBeFocused();
  await expect(nickname).toHaveValue("访客测试");
  await expect(message).toHaveValue("今天🙂天气真好");
});

async function expectProfileLeft(page: Page) {
  const profile = page.locator("main .profile");
  const content = page.locator("main .profile-content");
  await expect(profile).toHaveCount(1);
  await expect(profile).toBeVisible();
  await expect(content).toHaveCount(1);
  await expect(content).toBeVisible();
  const left = (await profile.boundingBox())!;
  const right = (await content.boundingBox())!;
  expect(left.x + left.width).toBeLessThanOrEqual(right.x);
  return content;
}

test("关于我左侧资料、右侧正文，无 Apex 与折叠栏", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/about");
  const content = await expectProfileLeft(page);
  await expect(content).toContainText("FPS");
  await expect(content).toContainText("关于这个小站");
  await expect(page.locator("main")).not.toContainText(/Apex/i);
  await expect(page.locator("main details, main summary, main [aria-expanded]")).toHaveCount(0);
});

test("资料栏出现在留言板和作品，不出现在文章列表及正文", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const path of ["/guestbook", "/works"]) {
    await page.goto(path);
    await expectProfileLeft(page);
  }
  for (const path of ["/posts", "/posts/orca-mobile", "/posts/building-ricyn"]) {
    await page.goto(path);
    await expect(page.locator("main .profile")).toHaveCount(0);
  }
});

test("首页与文章列表配图不受内页横幅影响", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const path of ["/", "/posts"]) {
    await page.goto(path);
    if (path === "/") {
      await expect(page.locator(".page-banner")).toHaveCount(0);
      await expect(page.locator(".hero .sky")).toBeVisible();
      await expect(page.locator(".hero h1")).toHaveCount(0);
    } else await expect(page.locator(".archive")).toBeVisible();
    const covers = page.locator(".story .cover");
    await expect(covers).toHaveCount(2);
    const firstCover = new URL("/local-preview/window-960.webp", page.url());
    await expect(covers.first().locator("img")).toHaveJSProperty("src", firstCover.href);
    for (const cover of await covers.all()) {
      await cover.scrollIntoViewIfNeeded();
      const image = cover.locator("img");
      await expect(image).toHaveAttribute("src", /\/local-preview\/.+\.webp/);
      await expect(image).toHaveAttribute("loading", "lazy");
      await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
      await expect(image).toHaveCSS("opacity", "1");
      const box = (await image.boundingBox())!;
      expect(box.width).toBeGreaterThan(20);
      expect(box.height).toBeGreaterThan(20);
    }
  }
});
