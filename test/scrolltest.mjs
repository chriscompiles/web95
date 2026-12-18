import puppeteer from "puppeteer-core"; import path from "node:path";
const EXT = path.resolve("../extension");
const b = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: "new",
  args: ["--no-sandbox", `--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
  ignoreDefaultArgs: ["--hide-scrollbars"], enableExtensions: [EXT],
  defaultViewport: { width: 700, height: 420, deviceScaleFactor: 2 } });
await new Promise(r => setTimeout(r, 800));
const p = await b.newPage(); await p.goto("http://localhost:8765/pages/scroll.html", { waitUntil: "load" });
await new Promise(r => setTimeout(r, 1200));
await p.screenshot({ path: "../preview/scroll.png" }); await b.close();
