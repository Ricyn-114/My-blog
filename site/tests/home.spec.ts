import { expect, test, type Page } from "@playwright/test";
import { tracks } from "../src/preview/content";
import { expectFixedNav, revealHeader } from "./navigation";

test("桌面导航收束，主题持久化，列表可到正文", async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto("/");
  const navLinks = await page.locator(".main-nav").getByRole("link").evaluateAll(items =>
    items.map(item => [item.textContent?.trim(), item.getAttribute("href")]));
  expect(navLinks).toEqual([["首页", "/"], ["文章", "/posts"], ["留言板", "/#guestbook"], ["关于我", "/about"]]);
  await expectFixedNav(page);
  const profile = page.locator(".profile");
  await expect(profile).toBeVisible();
  await expect(profile.getByRole("navigation")).toHaveCount(0);
  for (const name of ["首页", "文章", "留言板", "关于我"]) {
    await expect(profile.getByRole("link", { name, exact: true })).toHaveCount(0);
  }
  await expect(page.locator(".story")).toHaveCount(2);
  await expect(page.locator(".story .cover")).toHaveCount(2);
  await expect(page.getByText("看作品")).toHaveCount(0);
  await expect(page.locator(".story").first().locator("p")).toHaveText(
    "下面用 Windows 电脑 + 安卓手机 + Ubuntu 云服务器做一次 10 分钟的试连。",
  );
  await expect(page.locator(".story").last()).toContainText("小站搭建");
  await page.locator(".story a").first().hover();
  await page.locator("#recent").evaluate(el => el.scrollIntoView({behavior:"instant"}));
  await expect(page.locator("header")).toHaveClass("reading");
  await expect(page.locator("#recent-title")).toHaveText("文章列表");
  await expect(page.locator("#recent").getByText("全部文章")).toHaveCount(0);
  const title = (await page.locator("#recent-title").boundingBox())!;
  const story = (await page.locator(".story").first().boundingBox())!;
  expect(Math.abs(title.x + title.width / 2 - (story.x + story.width / 2))).toBeLessThan(2);
  const sidebar = (await page.locator(".profile").boundingBox())!;
  expect(sidebar.x + sidebar.width).toBeLessThanOrEqual(story.x);
  await revealHeader(page);
  await page.getByRole("button",{name:"切换深浅主题"}).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
  await revealHeader(page);
  await page.locator(".main-nav").getByRole("link",{name:"文章",exact:true}).click();
  await expect(page).toHaveURL(/posts$/);
  await expect(page.locator(".archive h2")).toHaveText(["2026"]);
  await expect(page.locator(".archive .story")).toHaveCount(2);
  await page.getByText("小站搭建",{exact:true}).click();
  await expect(page).toHaveURL(/posts\/building-ricyn$/);
  await expect(page.locator(".page-banner")).toContainText("小站搭建");
});

async function visitArticleAndWorks(page: Page) {
  await page.getByText("Orca 手机远程连接").click();
  await expect(page).toHaveURL(/posts\/orca-mobile$/);
  await revealHeader(page);
  await page.locator(".main-nav").getByRole("link", {name:"关于我", exact:true}).click();
  await expect(page).toHaveURL(/about$/);
  await page.locator("main").getByRole("link", {name:"作品", exact:true}).click();
  await expect(page).toHaveURL(/works$/);
  await page.getByRole("link", {name:/Ricyn 个人小站 2\.0/}).click();
  await expect(page).toHaveURL(/works\/ricyn$/);
  await page.goBack();
  await expect(page).toHaveURL(/works$/);
}

test("空歌单时首页和站内换页无播放器、无音频请求", async ({ page }) => {
  test.skip(tracks.length > 0, "仅检查空歌单");
  const requests: string[] = [];
  await page.route("**/*", route => {
    const request = route.request();
    if (request.resourceType() === "media" || /\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(new URL(request.url()).pathname)) {
      requests.push(request.url());
      return route.abort();
    }
    return route.continue();
  });
  const expectNoPlayer = async () => {
    await expect(page.getByRole("button", { name: "打开歌单", includeHidden: true })).toHaveCount(0);
    await expect(page.locator("audio, .player, .music-open, .playlist")).toHaveCount(0);
    expect(requests).toEqual([]);
  };
  await page.goto("/");
  await page.getByLabel("切换深浅主题").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expectNoPlayer();
  await visitArticleAndWorks(page);
  await expectNoPlayer();
  await revealHeader(page);
  await page.locator(".main-nav").getByText("关于我").click();
  await expect(page).toHaveURL(/about$/);
  await page.reload();
  await expectNoPlayer();
});

test("试听仅在点按后播放，跨页保留音轨和进度", async ({page}) => {
  test.skip(!tracks.length, "未配置音乐");
  const audio = page.locator("audio");
  await page.goto("/");
  await expect(audio).toHaveJSProperty("paused",true);
  await expect(audio).not.toHaveAttribute("src");
  const trigger = page.getByRole("button",{name:"打开歌单"});
  await trigger.click();
  await expect(audio).not.toHaveAttribute("src");
  await page.getByLabel("播放音乐").click();
  const seconds = () => audio.evaluate(el => (el as HTMLAudioElement).currentTime);
  await expect.poll(seconds).toBeGreaterThan(0.3);
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  const start = await seconds();
  await visitArticleAndWorks(page);
  await expect.poll(seconds).toBeGreaterThan(start);
  await revealHeader(page);
  await trigger.click();
  const list = page.getByRole("dialog");
  await list.getByLabel("下一首").click();
  await expect(audio).toHaveAttribute("src", tracks[1 % tracks.length].src);
  await expect.poll(seconds).toBeGreaterThan(.2);
  await list.getByLabel("暂停音乐").click();
  await page.keyboard.press("Escape");
  await revealHeader(page);
  await page.locator(".main-nav").getByText("关于我").click();
  await expect(page).toHaveURL(/about$/);
  await expect(audio).toHaveJSProperty("paused",true);
  await page.reload();
  await expect(audio).toHaveJSProperty("paused",true);
});

test.describe("手机", () => {
  test.use({isMobile:true,hasTouch:true,viewport:{width:390,height:844},reducedMotion:"reduce"});
  test("音源失败后换曲恢复，下一首缓冲时不显示暂停", async ({page}) => {
    test.skip(tracks.length < 2, "换曲需要两首音乐");
    await page.setViewportSize({width:320,height:640});
    let attempts = 0;
    let release!: () => void;
    const buffering = new Promise<void>(resolve => { release = resolve; });
    await page.route(tracks[0].src, async route => {
      if (++attempts === 1) return route.abort();
      await buffering;
      await route.continue();
    });
    await page.goto("/");
    await page.getByLabel("打开歌单").tap();
    await page.getByLabel("播放音乐").tap();
    const error = page.getByRole("dialog").getByRole("alert");
    await expect(error).toContainText("暂时无法播放");
    await page.locator(".track").last().tap();
    const now = page.locator(".now");
    await expect(now).toContainText("正在播放");
    await expect(error).toHaveCount(0);
    await page.locator("audio").evaluate(el => {
      const audio = el as HTMLAudioElement;
      audio.currentTime = audio.duration - .2;
    });
    try {
      await expect(now).toContainText(tracks[0].title + "加载中");
    } finally { release(); }
    await expect(now).toContainText(tracks[0].title + "正在播放");
  });
  test("手机首页移除作品直达，菜单触控和焦点正常，经关于我到作品保持音轨",async ({page})=>{
    await page.goto("/");
    await expect(page.locator(".hero h1, .welcome, .greeting")).toHaveCount(0);
    await expect(page.locator(".current")).toHaveCSS("animation-name","none");
    await expect(page.locator("html")).toHaveCSS("scroll-behavior","auto");
    const menu = page.getByRole("button",{name:"打开菜单"});
    await menu.tap();
    await expect(page.getByRole("dialog").getByRole("navigation").getByRole("link")).toHaveCount(4);
    const menuLinks = await page.getByRole("dialog").getByRole("navigation").getByRole("link").evaluateAll(items =>
      items.map(item => [item.textContent?.trim(), item.getAttribute("href")]));
    expect(menuLinks).toEqual([["首页", "/"], ["文章", "/posts"], ["留言板", "/#guestbook"], ["关于我", "/about"]]);
    await page.keyboard.press("Escape");
    await expect(menu).toBeFocused();
    await menu.tap();
    await page.touchscreen.tap(180,510);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator("html")).not.toHaveCSS("overflow","hidden");
    await menu.tap();
    await page.getByRole("dialog").getByText("文章").tap();
    await expect(page).toHaveURL(/posts$/);
    await menu.tap();
    await page.getByRole("dialog").getByText("首页").tap();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText("看作品")).toHaveCount(0);
    await expect(page.locator('main a[href="/works"]')).toHaveCount(0);
    await revealHeader(page);
    if (tracks.length) {
      await page.locator(".player button.music-open").tap();
      await page.locator(".track").last().tap();
      await expect(page.locator("audio")).toHaveJSProperty("paused",false);
      await page.getByLabel("关闭歌单").tap();
    }
    await menu.tap();
    await page.getByRole("dialog").getByText("关于我").tap();
    await expect(page).toHaveURL(/about$/);
    const audio = page.locator("audio");
    if (tracks.length) {
      await expect(audio).toHaveAttribute("src", tracks[tracks.length - 1].src);
      await expect(audio).toHaveJSProperty("paused", false);
    }
    await page.locator("main").getByRole("link", {name:"作品", exact:true}).tap();
    await expect(page).toHaveURL(/works$/);
    if (tracks.length) {
      await expect(audio).toHaveAttribute("src", tracks[tracks.length - 1].src);
      await expect(audio).toHaveJSProperty("paused", false);
    }
  });
});

test("响应式边界和图片加载失败",async ({page})=>{
  await page.route("**/*.webp", route => route.abort());
  await page.goto("/");
  for (const width of [320,390,760,761,850,1024,1280,1366,1440,1920]) {
    await page.setViewportSize({width,height:800});
    // Start each width from the top so scroll offsets never carry over between sizes.
    await page.evaluate(() => window.scrollTo({top:0,behavior:"instant"}));
    // Classic scrollbars reserve part of the viewport. Content must fit the remaining space.
    expect(await page.locator("body").evaluate(body => body.scrollWidth - body.clientWidth)).toBe(0);
    await expect(page.locator("h1")).toBeVisible();
    await page.evaluate(()=> window.scrollTo({top:document.body.scrollHeight,behavior:"instant"}));
    await expect(page.locator("header")).toHaveClass("reading");
    if (width>760) {
      const nav = await page.locator(".main-nav").boundingBox();
      const controls = page.locator("header .theme-button, header .player");
      await expect(controls).toHaveCount(tracks.length ? 2 : 1);
      for (const button of await controls.all()) {
        const box = (await button.boundingBox())!;
        expect(box.x >= nav!.x + nav!.width || box.x + box.width <= nav!.x).toBeTruthy();
      }
    }
  }
  await page.locator(".story h3").first().click();
  await expect(page).toHaveURL(/posts\/orca-mobile$/);
});

test("首屏收束、交错配图", async ({page})=>{
  await page.setViewportSize({width:1440,height:900});
  await page.goto("/");
  await expectFixedNav(page);
  await page.mouse.wheel(0,180);
  await expect(page.locator("header")).toHaveClass("compact");
  await expectFixedNav(page);
  // 桌面首图靠右，第二张靠左。
  const sides = await page.locator(".illustrated").evaluateAll(items => items.map(item =>
    item.querySelector(".cover")!.getBoundingClientRect().left < item.querySelector("h3")!.getBoundingClientRect().left
  ));
  expect(sides).toEqual([false,true]);
  await revealHeader(page);
});

test("键盘控制播放、切歌进度与暂停位置", async ({page})=>{
  test.skip(!tracks.length, "未配置音乐");
  await page.setViewportSize({width:1440,height:900});
  await page.goto("/");
  const button = page.getByLabel("打开歌单");
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("播放音乐")).toBeFocused();
  await page.keyboard.press("Space");
  const slider = page.getByLabel("播放进度");
  await expect(slider).toBeEnabled();
  // Let the first timeupdate reach the slider before testing a seek back to zero.
  await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(0);
  await page.getByLabel("暂停音乐").click();
  await expect(page.locator("audio")).toHaveJSProperty("paused", true);
  await slider.focus();
  await slider.press("Home");
  await expect(slider).toHaveValue("0");
  await expect(page.locator("audio")).toHaveJSProperty("seeking", false);
  await slider.press("ArrowRight");
  await expect.poll(()=>page.locator("audio").evaluate(a=>(a as HTMLAudioElement).currentTime)).toBeCloseTo(.1,1);
  await page.getByLabel("下一首").click({clickCount:3});
  await expect(page.locator("audio")).toHaveAttribute("src", tracks[3 % tracks.length].src);
  await expect(page.getByLabel("暂停音乐")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button).toBeFocused();
});

test("从首屏进入文章列表后展开歌单，不挡导航和两侧的文章标题", async ({page})=>{
  await page.goto("/");
  for (const width of [761,1024,1280,1366,1440,1600,1800]) {
    await page.setViewportSize({width,height:720});
    await page.locator("#recent").evaluate(el => el.scrollIntoView({behavior:"instant"}));
    await expect(page.locator("header")).toHaveClass("reading");
    await revealHeader(page);
    await expect(page.locator("header")).toHaveClass("reading");
    await expectFixedNav(page);
    if (!tracks.length) continue;
    await page.getByLabel("打开歌单").click();
    const panel = page.getByRole("dialog");
    await panel.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
    const box = (await panel.boundingBox())!;
    const targets = [
      page.locator(".main-nav").getByRole("link",{name:"文章",exact:true}),
      page.locator("#recent-title"),
      ...await page.locator(".story h3").all(),
    ];
    for (const target of targets) {
      const rect = (await target.boundingBox())!;
      expect(box.x >= rect.x + rect.width || box.x + box.width <= rect.x ||
        box.y >= rect.y + rect.height || box.y + box.height <= rect.y).toBe(true);
    }
    await page.keyboard.press("Escape");
  }
});
