import puppeteer from "puppeteer-core"; import path from "node:path";
const EXT = path.resolve(process.env.EXT || "../extension");
const b = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", `--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`], enableExtensions: [EXT] });
await new Promise(r => setTimeout(r, 800));
const sw = b.targets().find(t => t.type() === "service_worker");
const p = await b.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
await p.goto("http://localhost:8765/pages/landing.html", { waitUntil: "load" }); await new Promise(r => setTimeout(r, 800));
console.log("sw:", !!sw, "frame:", await p.evaluate(() => !!document.querySelector("web95-frame")), "errors:", errs.length);
await b.close();
