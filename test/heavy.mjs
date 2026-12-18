import puppeteer from "puppeteer-core"; import path from "node:path";
const EXT = path.resolve("../extension");
for (const withExt of [false, true]) {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: "new",
    args: ["--no-sandbox", ...(withExt ? [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] : [])],
    ...(withExt ? { enableExtensions: [EXT] } : {}), defaultViewport: { width: 1280, height: 800 } });
  await new Promise(r => setTimeout(r, 800));
  const p = await b.newPage(); await p.goto("http://localhost:8765/pages/feed.html", { waitUntil: "load" });
  await new Promise(r => setTimeout(r, 1000));
  const res = await p.evaluate(async () => {
    const long = [];
    new PerformanceObserver(l => l.getEntries().forEach(e => long.push(Math.round(e.duration)))).observe({ type: "longtask" });
    const main = document.querySelector("main"), tpl = document.querySelector(".post");
    for (let i = 0; i < 4000; i++) main.appendChild(tpl.cloneNode(true));
    await new Promise(r => setTimeout(r, 6000));
    return long;
  });
  console.log(withExt ? "with Web95:" : "plain:", res, "total", res.reduce((a, b) => a + b, 0));
  await b.close();
}
