import puppeteer from "puppeteer-core"; import path from "node:path";
const EXT = path.resolve(process.env.EXT || "../extension");
const PAGE = process.env.PAGE || "xlike";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new",
  args: ["--no-sandbox", `--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`], enableExtensions: [EXT], defaultViewport: { width: 1280, height: 800 } });
await new Promise(r => setTimeout(r, 800));
const p = await b.newPage();
await p.goto(`http://localhost:8765/pages/${PAGE}.html`, { waitUntil: "load" });
await p.evaluate(() => { window.__long = []; new PerformanceObserver(l => l.getEntries().forEach(e => window.__long.push(Math.round(e.duration)))).observe({ type: "longtask" }); });
for (const t of [1, 2, 3, 4, 6, 8]) {
  await new Promise(r => setTimeout(r, 1000 * (t - (globalThis.__prev || 0)))); globalThis.__prev = t;
  console.log(`t=${t}s`, JSON.stringify(await p.evaluate(() => {
    const bg = s => getComputedStyle(document.querySelector(s)).backgroundColor;
    return {
      painted: document.querySelectorAll("[data-w95bg]").length,
      main: bg("#main"), hdr: bg("#hdr"), panel: bg("#panel1"), late: bg("#late"), postBtn: bg("#postbtn"),
      darkLeft: [...document.querySelectorAll("body *")].filter(e => !e.tagName.startsWith("WEB95") && getComputedStyle(e).backgroundColor === "rgb(0, 0, 0)").length,
    };
  })));
}
console.log("long tasks over 50ms (page has its own 18ms busy loop):", await p.evaluate(() => window.__long.filter(x => x > 50)));
await p.screenshot({ path: "../preview/xlike.png" });
await b.close();
