const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.BASE_URL || 'http://127.0.0.1:4176';
const storage = 'https://xpeyxxezokltetdfvuti.supabase.co/storage/v1/object/public/futurelearn/';

(async () => {
  const browser = await chromium.launch({ headless: true, channel: process.env.BROWSER_CHANNEL || 'chrome' });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
    const localImages = new Set();
    page.on('request', request => {
      if (request.resourceType() === 'image' && request.url().startsWith(base)) localImages.add(request.url());
    });
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.locator('.site-header__logo-img').waitFor();
    // Trigger lazy images without changing the page's layout or image URLs.
    await page.locator('img').evaluateAll(images => images.forEach(image => { image.loading = 'eager'; }));
    await page.waitForFunction(prefix => {
      const images = [...document.images].filter(image => image.src.startsWith(prefix));
      return images.length >= 10 && images.every(image => image.complete && image.naturalWidth > 0);
    }, storage, { timeout: 60000 });
    const result = await page.evaluate(prefix => ({
      images: [...document.images].filter(image => image.src.startsWith(prefix)).length,
      favicon: document.querySelector('link[rel="icon"]').href,
      backgrounds: ['.hero__slide--learning', '.hero__slide--brand'].map(selector => getComputedStyle(document.querySelector(selector)).backgroundImage),
    }), storage);
    assert(result.favicon.startsWith(storage));
    assert(result.backgrounds.every(value => value.includes(storage)));
    assert.deepEqual([...localImages], [], 'The browser must not request project images from the website origin');
    console.log(`Browser verified: ${result.images} Supabase images decoded; online backgrounds and favicon; no local image requests.`);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
