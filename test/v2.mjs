// v0.2 checks: Maps-style app layout, Google-style search box, BBC-style logo link.
import puppeteer from "puppeteer-core";
import path from "node:path";

const EXT = path.resolve(process.env.EXT || "../extension");
const BASE = "http://localhost:8765/pages/";
const OUT = path.resolve("../preview");
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function launch(withExt) {
  return puppeteer.launch({
    executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: "new",
    args: ["--no-sandbox", "--disable-gpu", ...(withExt ? [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] : [])],
    ignoreDefaultArgs: ["--hide-scrollbars"],
    defaultViewport: { width: 1280, height: 800 },
    ...(withExt ? { enableExtensions: [EXT] } : {}),
  });
}
const plain = await launch(false);
const b = await launch(true);
await sleep(800);
const results = {};

async function open(name) {
  const p0 = await plain.newPage();
  await p0.goto(BASE + name + ".html", { waitUntil: "load" });
  await p0.screenshot({ path: `${OUT}/v2-${name}-before.png` });
  await p0.close();
  const p = await b.newPage();
  const errs = [];
  p.on("pageerror", e => errs.push(e.message));
  await p.goto(BASE + name + ".html", { waitUntil: "load" });
  await sleep(1500);
  await p.screenshot({ path: `${OUT}/v2-${name}-after.png` });
  return { p, errs };
}

// --- maps
{
  const { p, errs } = await open("maps");
  results.maps = await p.evaluate(() => {
    const top = id => Math.round(document.querySelector(id).getBoundingClientRect().top);
    const bottom = id => Math.round(innerHeight - document.querySelector(id).getBoundingClientRect().bottom);
    return { cls: document.documentElement.className, appTop: top("#app"), searchTop: top("#search"), menuTop: top("#menu"),
      zoomGapFromBottom: bottom("#zoom"), layersGapFromBottom: bottom("#layers") };
  });
  results.maps.errors = errs;
  await p.close();
}
// --- google
{
  const { p, errs } = await open("google");
  results.google = await p.evaluate(() => ({
    boxField: document.querySelector(".box").hasAttribute("data-w95field"),
    textareaBare: document.querySelector(".box textarea").hasAttribute("data-w95bare"),
    fadeRemoved: document.querySelector(".fade").hasAttribute("data-w95grad"),
    chipPseudoRemoved: document.querySelector(".chip").hasAttribute("data-w95grad-a"),
    chipAfterBg: getComputedStyle(document.querySelector(".chip"), "::after").backgroundImage,
    plainInputsBare: [...document.querySelectorAll(".result input")].map(i => i.hasAttribute("data-w95bare")),
  }));
  results.google.errors = errs;
  await p.close();
}
// --- bbc
{
  const { p, errs } = await open("bbc");
  results.bbc = await p.evaluate(() => {
    const logo = document.querySelector("#logo");
    return {
      logoImgLink: logo.hasAttribute("data-w95imglink"),
      logoColor: getComputedStyle(logo).color,
      logoSvgColor: getComputedStyle(logo.querySelector("svg")).color,
      newsLinkImg: document.querySelector("#newslink").hasAttribute("data-w95imglink"),
      newsLinkColor: getComputedStyle(document.querySelector("#newslink")).color,
      darkIconInk: document.querySelector(".darkicon").hasAttribute("data-w95ink"),
      darkIconColor: getComputedStyle(document.querySelector(".darkicon")).color,
      overlayHeaderTop: Math.round(document.querySelector("#ohdr").getBoundingClientRect().top + scrollY),
      tooltipTop: Math.round(document.querySelector("#tip").getBoundingClientRect().top + scrollY),
    };
  });
  // scroll and come back: overlay header must stay put, tooltip must not move
  await p.mouse.wheel({ deltaY: 900 }); await sleep(900);
  await p.mouse.wheel({ deltaY: -900 }); await sleep(900);
  results.bbc.afterScroll = await p.evaluate(() => ({
    overlayHeaderTop: Math.round(document.querySelector("#ohdr").getBoundingClientRect().top + scrollY),
    tooltipTop: Math.round(document.querySelector("#tip").getBoundingClientRect().top + scrollY),
  }));
  results.bbc.errors = errs;
  await p.close();
}
console.log(JSON.stringify(results, null, 1));
await plain.close();
await b.close();
