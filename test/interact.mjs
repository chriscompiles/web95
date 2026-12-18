// Interaction checks: status bar hover, compact mode, switching off/on, heavy-page cost.
import puppeteer from "puppeteer-core";
import path from "node:path";

const EXT = path.resolve("../extension");
const BASE = "http://localhost:8765/pages/";
const OUT = path.resolve("../preview");
const sleep = ms => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: "new",
  args: ["--no-sandbox", "--disable-gpu", `--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
  defaultViewport: { width: 1280, height: 800 },
  enableExtensions: [EXT],
});
await sleep(800);
const sw = browser.targets().find(t => t.type() === "service_worker");
const extId = new URL(sw.url()).host;
const ctl = await browser.newPage();
await ctl.goto(`chrome-extension://${extId}/popup/popup.html`);
const set = async patch => { await ctl.evaluate(p => chrome.storage.sync.set(p), patch); await sleep(500); };

const page = await browser.newPage();
const errors = [];
page.on("pageerror", e => errors.push(e.message));
await page.goto(BASE + "article.html", { waitUntil: "load" });
await sleep(1200);

// 1. hover a link → status bar shows its URL
const link = await page.$('a[href^="https://www.spacejam"]');
const box = await link.boundingBox();
await page.mouse.move(box.x + 5, box.y + 5);
await sleep(300);
await page.screenshot({ path: `${OUT}/status-hover.png`, clip: { x: 0, y: 760, width: 1280, height: 40 } });

// 2. compact toolbars
await set({ compact: true });
const compact = await page.evaluate(() => ({
  cls: document.documentElement.className, mt: getComputedStyle(document.documentElement).marginTop,
  navTop: document.querySelector(".topnav").style.top,
}));
console.log("compact:", compact);
await page.screenshot({ path: `${OUT}/article-compact.png` });

// 3. switch off entirely → page back to normal, sticky nav restored
await set({ enabled: false });
const off = await page.evaluate(() => ({
  cls: document.documentElement.className, mt: getComputedStyle(document.documentElement).marginTop,
  navTop: document.querySelector(".topnav").style.top,
  bg: getComputedStyle(document.body).backgroundColor,
  frameDisplay: document.querySelector("web95-frame").style.display,
}));
console.log("off:", off);
await page.screenshot({ path: `${OUT}/article-off.png` });

// 4. back on, full toolbars, white background
await set({ enabled: true, compact: false, bg: "white" });
const on = await page.evaluate(() => ({
  cls: document.documentElement.className, mt: getComputedStyle(document.documentElement).marginTop,
  navTop: document.querySelector(".topnav").style.top, bg: getComputedStyle(document.body).backgroundColor,
}));
console.log("on+white:", on);
await page.screenshot({ path: `${OUT}/article-white.png` });
await set({ bg: "grey" });

// 5. per-site off
await set({ disabledSites: ["localhost"] });
console.log("site off:", await page.evaluate(() => document.documentElement.className));
await set({ disabledSites: [] });

// 6. heavy page: 4000 posts inserted dynamically, measure long tasks
const heavy = await browser.newPage();
await heavy.goto(BASE + "feed.html", { waitUntil: "load" });
await sleep(800);
const perf = await heavy.evaluate(async () => {
  const long = [];
  new PerformanceObserver(l => l.getEntries().forEach(e => long.push(Math.round(e.duration)))).observe({ type: "longtask", buffered: false });
  const main = document.querySelector("main");
  const tpl = document.querySelector(".post");
  const t0 = performance.now();
  for (let i = 0; i < 4000; i++) main.appendChild(tpl.cloneNode(true));
  const insert = performance.now() - t0;
  // wait until painter has processed everything
  const start = performance.now();
  while (performance.now() - start < 20000) {
    await new Promise(r => setTimeout(r, 250));
    const last = main.lastElementChild.querySelector(".avatar");
    if (document.querySelectorAll(".post").length > 4000 && main.lastElementChild.querySelector("[role=button]")) {
      // posts have no bg; check a fixed marker: painter marks 'seen' silently, so watch the queue drain via idle time
    }
    if (performance.now() - start > 4000) break;
  }
  return { elements: document.querySelectorAll("*").length, insertMs: Math.round(insert), longTasks: long.slice(0, 15), maxLong: Math.max(0, ...long) };
});
console.log("heavy:", perf);
console.log(errors.length ? "PAGE ERRORS: " + errors.join(" | ") : "no page errors");
await browser.close();
