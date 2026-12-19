// Like heavy.mjs, but also checks the 4,000 inserted posts actually get restyled, and how long that takes.
import puppeteer from "puppeteer-core"; import path from "node:path";
const EXT = path.resolve("../extension");
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new",
  args: ["--no-sandbox", `--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`], enableExtensions: [EXT], defaultViewport: { width: 1280, height: 800 } });
await new Promise(r => setTimeout(r, 800));
const p = await b.newPage(); await p.goto("http://localhost:8765/pages/feed.html", { waitUntil: "load" });
await new Promise(r => setTimeout(r, 1000));
const res = await p.evaluate(async () => {
  const main = document.querySelector("main"), tpl = document.querySelector(".post");
  tpl.style.background = "#111"; // give posts a dark background so we can see them get flattened
  for (let i = 0; i < 4000; i++) main.appendChild(tpl.cloneNode(true));
  const t0 = performance.now();
  while (performance.now() - t0 < 20000) {
    await new Promise(r => setTimeout(r, 200));
    const last = main.lastElementChild;
    if (last.hasAttribute("data-w95bg")) return { allPaintedAfterMs: Math.round(performance.now() - t0) };
  }
  return { allPaintedAfterMs: "not within 20s", painted: document.querySelectorAll(".post[data-w95bg]").length };
});
console.log("4,000 new dark posts:", res);
await b.close();
