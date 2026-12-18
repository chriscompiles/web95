// Loads the extension in Chrome and screenshots the test pages before/after.
import puppeteer from "puppeteer-core";
import path from "node:path";

const EXT = path.resolve("../extension");
const BASE = "http://localhost:8765/pages/";
const OUT = path.resolve("../preview");
const pages = process.argv.slice(2).length ? process.argv.slice(2) : ["landing", "feed", "article"];
const scale = Number(process.env.SCALE || 1);
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function launch(withExt) {
  return puppeteer.launch({
    executablePath: process.env.CHROME || "/usr/bin/google-chrome",
    headless: "new",
    args: [
      "--no-sandbox", "--disable-gpu", "--hide-scrollbars=false", "--window-size=1280,800",
      ...(withExt ? [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] : []),
    ],
    defaultViewport: { width: 1280, height: 800, deviceScaleFactor: scale },
    ignoreDefaultArgs: ["--hide-scrollbars"],
    ...(withExt ? { enableExtensions: [EXT] } : {}),
  });
}

const plain = await launch(false);
const retro = await launch(true);
await sleep(800);

// find the extension id from its service worker
const targets = retro.targets();
const sw = targets.find(t => t.type() === "service_worker" && t.url().startsWith("chrome-extension://"));
const extId = sw ? new URL(sw.url()).host : null;
console.log("extension id:", extId);

for (const name of pages) {
  const url = BASE + name + ".html";
  const p1 = await plain.newPage();
  await p1.goto(url, { waitUntil: "load" });
  await sleep(300);
  await p1.screenshot({ path: `${OUT}/${name}-before.png` });
  await p1.close();

  const p2 = await retro.newPage();
  const errors = [];
  p2.on("pageerror", e => errors.push(e.message));
  p2.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await p2.goto(url, { waitUntil: "load" });
  await sleep(1500);
  await p2.screenshot({ path: `${OUT}/${name}-after.png` });
  const info = await p2.evaluate(() => ({
    htmlClass: document.documentElement.className,
    marginTop: getComputedStyle(document.documentElement).marginTop,
    frame: !!document.querySelector("web95-frame"),
    painted: document.querySelectorAll("[data-w95bg]").length,
    grads: document.querySelectorAll("[data-w95grad]").length,
    pinned: [...document.querySelectorAll("*")].filter(e => e.style.getPropertyPriority("top") === "important" || e.style.getPropertyPriority("bottom") === "important")
      .map(e => `${e.tagName.toLowerCase()}.${e.className} top=${e.style.top} bottom=${e.style.bottom}`),
  }));
  console.log(name, JSON.stringify(info, null, 1), errors.length ? "ERRORS: " + errors.join(" | ") : "no errors");

  if (name === "landing") {
    // scroll a bit, open the Go menu
    await p2.mouse.wheel({ deltaY: 700 });
    await sleep(700);
    const goX = await p2.evaluate(() => 0); // menus are inside a closed shadow root; click by position
    await p2.mouse.click(108, 32);
    await sleep(300);
    await p2.mouse.move(150, 160);
    await sleep(200);
    await p2.screenshot({ path: `${OUT}/${name}-menu.png` });
    await p2.keyboard.press("Escape");
    // hover a link so the status bar shows its URL
    await p2.mouse.wheel({ deltaY: -2000 });
    await sleep(500);
  }
  await p2.close();
}

if (extId) {
  const pp = await retro.newPage();
  await pp.setViewport({ width: 340, height: 520, deviceScaleFactor: scale });
  await pp.goto(`chrome-extension://${extId}/popup/popup.html`);
  await sleep(500);
  await pp.screenshot({ path: `${OUT}/popup.png` });
  await pp.close();
}

await plain.close();
await retro.close();
