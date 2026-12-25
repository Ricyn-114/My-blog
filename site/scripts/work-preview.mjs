// Run from site/ with the local preview already running on port 3022.
import { chromium } from "@playwright/test";
import sharp from "sharp";

const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    colorScheme: "light",
    reducedMotion: "reduce",
  });
  await page.goto("http://127.0.0.1:3022/");
  await page.locator(".home .hero").waitFor();
  await page.evaluate(() => document.fonts.ready);
  const image = await page.screenshot({ style: "nextjs-portal { display:none !important }" });
  await sharp(image).resize(900).webp({ quality: 92 }).toFile("public/local-preview/ricyn-work.webp");
} finally {
  await browser.close();
}
