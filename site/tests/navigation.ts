import { expect, type Page } from "@playwright/test";

export async function expectHeaderShown(page: Page) {
  await expect(page.locator("header")).toBeInViewport({ ratio: 1 });
}

export async function expectHeaderHidden(page: Page) {
  await expect.poll(() => page.locator("header").evaluate(el => el.getBoundingClientRect().bottom))
    .toBeLessThanOrEqual(0);
}

export async function revealHeader(page: Page, step = 16) {
  // Let smooth fragment navigation finish before changing direction.
  await page.evaluate(async distance => {
    let previous = window.scrollY;
    for (let stable = 0; stable < 3;) {
      await new Promise(requestAnimationFrame);
      stable = previous === window.scrollY ? stable + 1 : 0;
      previous = window.scrollY;
    }
    window.scrollBy({ top: -distance, behavior: "instant" });
  }, step);
  await expectHeaderShown(page);
}

export async function expectFixedNav(page: Page) {
  const nav = page.locator(".main-nav");
  await expect(nav).toHaveCSS("width", "398px");
  await expect(nav).not.toHaveClass(/glass/);
  await expect(nav).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(nav).toHaveCSS("border-radius", "0px");
}
