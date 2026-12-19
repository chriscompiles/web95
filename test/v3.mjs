// v0.3 checks: dial-up pictures, GeoCities mode (both tiles), Maps-style address rewriting.
import puppeteer from "puppeteer-core";
import path from "node:path";
import fs from "node:fs";

const EXT = path.resolve(process.env.EXT || "../extension");
const BASE = "http://localhost:8765/pages/";
const OUT = path.resolve("../preview");
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: "new",
  args: ["--no-sandbox", "--disable-gpu", `--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
  ignoreDefaultArgs: ["--hide-scrollbars"], enableExtensions: [EXT],
  defaultViewport: { width: 1280, height: 800 },
});
await sleep(800);
const sw = browser.targets().find(t => t.type() === "service_worker");
const extId = new URL(sw.url()).host;
const ctl = await browser.newPage();
await ctl.goto(`chrome-extension://${extId}/popup/popup.html`);
const set = async patch => { await ctl.evaluate(p => chrome.storage.sync.set(p), patch); await sleep(400); };
const out = {};
const errors = [];
async function open(name, wait = 1500) {
  const p = await browser.newPage();
  p.on("pageerror", e => errors.push(`${name}: ${e.message}`));
  await p.goto(BASE + name + ".html", { waitUntil: "load" });
  await sleep(wait);
  return p;
}
const states = p => p.evaluate(() => [...document.images].map(i => i.getAttribute("data-w95dl")));

// ---------------------------------------------------------------- dial-up
await set({ modem: "28k", theme: "classic" });
{
  const p = await open("pictures", 0);
  const timeline = [];
  for (const t of [300, 1200, 2600, 4500, 9000]) {
    await sleep(t - (timeline.length ? [300, 1200, 2600, 4500, 9000][timeline.length - 1] : 0));
    timeline.push({ t, states: await states(p), loading: await p.evaluate(() => document.querySelector("web95-frame")?.hasAttribute("loading")) });
    if (t === 1200) await p.screenshot({ path: `${OUT}/v3-dialup-early.png` });
    if (t === 2600) await p.screenshot({ path: `${OUT}/v3-dialup-mid.png` });
  }
  out.dialupTimeline = timeline;
  // the picture further down only starts once you scroll to it
  await p.evaluate(() => window.scrollTo(0, 1400));
  await sleep(300);
  out.belowFoldAfterScroll = await states(p);
  await sleep(6000);
  out.belowFoldLater = await states(p);
  // switching dial-up off shows everything immediately
  await set({ modem: "off" });
  out.afterOff = await p.evaluate(() => ({ cls: document.documentElement.classList.contains("web95-dialup"),
    clip: [...document.images].map(i => getComputedStyle(i).clipPath) }));
  await p.close();
}

// ---------------------------------------------------------------- GeoCities (starfield)
await set({ modem: "off", theme: "geocities", geoTile: "stars", geoSparkles: true, geoBadges: true });
for (const name of ["landing", "feed", "article", "bbc"]) {
  const p = await open(name);
  if (name === "landing") {
    // wiggle the mouse to make a sparkle trail
    for (let i = 0; i < 30; i++) { await p.mouse.move(400 + i * 14, 420 + Math.sin(i / 3) * 40); await sleep(12); }
  }
  await p.screenshot({ path: `${OUT}/v3-geo-${name}.png` });
  if (name === "article") {
    out.geoArticle = await p.evaluate(() => ({
      cls: document.documentElement.className,
      bodyBg: getComputedStyle(document.body).backgroundImage.slice(0, 30),
      pText: getComputedStyle(document.querySelector("article p")).color,
      h1: [getComputedStyle(document.querySelector("h1")).color, getComputedStyle(document.querySelector("h1")).fontFamily.slice(0, 30)],
      link: getComputedStyle(document.querySelector("p a")).color,
      navStickyBg: getComputedStyle(document.querySelector(".topnav")).backgroundImage.slice(0, 20),
      geoHost: !!document.querySelector("web95-geo"),
    }));
  }
  await p.close();
}
// GeoCities (sky)
await set({ geoTile: "sky" });
{
  const p = await open("article");
  await p.screenshot({ path: `${OUT}/v3-geo-sky-article.png` });
  await p.close();
}
// hit counter goes up per visit
out.visits = await ctl.evaluate(() => new Promise(r => chrome.storage.local.get({ visits: {} }, v => r(v.visits))));

// ---------------------------------------------------------------- Maps-style address rewriting
await set({ theme: "classic" });
{
  const p = await open("spa");
  await p.evaluate(() => window.pan());
  const samples = [];
  for (let i = 0; i < 12; i++) { await sleep(200); samples.push(await p.evaluate(() => document.querySelector("web95-frame").hasAttribute("loading"))); }
  out.loadingDuringPan = samples;
  await p.click("#push");
  await sleep(30);
  out.pushStateLoading = await p.evaluate(() => document.querySelector("web95-frame").hasAttribute("loading"));
  await sleep(600);
  out.pushStateAfter = await p.evaluate(() => document.querySelector("web95-frame").hasAttribute("loading"));
  await p.close();
}

// ---------------------------------------------------------------- settings window
{
  const p = await browser.newPage();
  await p.setViewport({ width: 340, height: 560 });
  await p.goto(`chrome-extension://${extId}/popup/popup.html`);
  await sleep(400);
  await p.click('[data-tab="effects"]');
  await sleep(200);
  await p.screenshot({ path: `${OUT}/v3-popup-effects.png` });
  await p.close();
}
await set({ theme: "classic", geoTile: "stars", modem: "off" });
console.log(JSON.stringify(out, null, 1));
console.log(errors.length ? "PAGE ERRORS:\n" + errors.join("\n") : "no page errors");
await browser.close();
