// Web95 — the retro browser window drawn around the page.
// Lives in a closed shadow root so the page can't restyle it (and vice versa).

const W95_FRAME_TOP = 114;
const W95_FRAME_TOP_COMPACT = 50;
const W95_FRAME_BOTTOM = 22;

// Run cb as soon as <body> exists (content scripts start before it does).
function w95WhenBody(cb) {
  if (document.body) return cb();
  const mo = new MutationObserver(() => {
    if (document.body) { mo.disconnect(); cb(); }
  });
  mo.observe(document.documentElement, { childList: true });
}

const W95Frame = (() => {
  const A = W95_ASSETS;
  let host = null, shadow = null, $ = {}, mounted = false;
  let settings = {};
  let hooks = {};
  let idleText = "Done";
  let loading = false;
  let openMenu = null;

  // tiny pixel-bitmap → crisp inline SVG
  function pix(rows, color = "#000") {
    const w = rows[0].length, h = rows.length;
    let r = "";
    rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== ".") r += `<rect x="${x}" y="${y}" width="1" height="1"/>`; }));
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="${color}" shape-rendering="crispEdges">${r}</svg>`;
  }
  const GLYPH = {
    min: pix(["......", "......", "......", "......", "......", "......", "######", "######"]),
    max: pix(["#########", "#########", "#.......#", "#.......#", "#.......#", "#.......#", "#.......#", "#########"]),
    restore: pix(["..######", "..######", "..#....#", "######.#", "######.#", "#....###", "#....#..", "######.."]),
    close: pix(["##....##", ".##..##.", "..####..", "...##...", "..####..", ".##..##.", "##....##"]),
    tick: pix([".....#", "....##", "#..###", "##.##.", "####..", ".##..."]),
    arrowR: pix(["#...", "##..", "###.", "####", "###.", "##..", "#..."]),
    goArrow: pix(["....#....", "....##...", "#######..", "########.", "#######..", "....##...", "....#...."], "#008000"),
  };

  const MENUS = {
    file: [
      { label: "New Window", action: "newWindow" },
      { label: "Print...", action: "print" },
      "-",
      { label: "Work Offline", disabled: true },
      { label: "Turn Web95 Off", action: "turnOff" },
      { label: "Close Frame", action: "closeFrame" },
    ],
    edit: [
      { label: "Cut", disabled: true },
      { label: "Copy", action: "copy" },
      { label: "Paste", disabled: true },
      "-",
      { label: "Select All", action: "selectAll" },
      "-",
      { label: "Find (on This Page)...", disabled: true },
    ],
    view: [
      { label: "Compact Toolbars", setting: "compact" },
      { label: "Classic Pointers", setting: "cursor" },
      { label: "White Background", setting: "bg", value: "white", off: "grey" },
      "-",
      { label: "GeoCities Mode", setting: "theme", value: "geocities", off: "classic" },
      { label: "Dial-up Pictures", action: "toggleModem", checked: s => !!s.modem && s.modem !== "off" },
      "-",
      { label: "Refresh", action: "refresh" },
      { label: "Full Screen", action: "fullscreen" },
    ],
    go: [
      { label: "Back", action: "back" },
      { label: "Forward", action: "forward" },
      { label: "Home Page", action: "home" },
      { label: "Search the Web", action: "search" },
      "-",
      { label: "This Site in 1996", action: "wayback", year: 1996 },
      { label: "This Site in 1999", action: "wayback", year: 1999 },
      { label: "This Site in 2003", action: "wayback", year: 2003 },
    ],
    favorites: [
      { label: "Add to Favorites...", disabled: true },
      { label: "Organize Favorites...", disabled: true },
      "-",
      { label: "Yahoo! (1996)", url: "https://web.archive.org/web/1996/http://www.yahoo.com/" },
      { label: "Amazon.com (1998)", url: "https://web.archive.org/web/1998/http://www.amazon.com/" },
      { label: "GeoCities (1999)", url: "https://web.archive.org/web/1999/http://www.geocities.com/" },
      { label: "Ask Jeeves (2000)", url: "https://web.archive.org/web/2000/http://www.ask.com/" },
      { label: "Space Jam (1996, still online!)", url: "https://www.spacejam.com/1996/" },
    ],
    tools: [
      { label: "Web95 Options...", action: "options" },
    ],
    help: [
      { label: "About Web95", action: "about" },
    ],
  };
  const MENU_LABELS = [["file", "F", "ile"], ["edit", "E", "dit"], ["view", "V", "iew"], ["go", "G", "o"],
    ["favorites", "F", "avorites"], ["tools", "T", "ools"], ["help", "H", "elp"]];

  const TOOLS = [
    ["back", "Back"], ["forward", "Forward"], ["stop", "Stop"], ["refresh", "Refresh"], ["home", "Home"], "|",
    ["search", "Search"], ["favorites", "Favorites"], ["history", "History"], "|", ["print", "Print"],
  ];

  function css() {
    const ui = `"Pixelated MS Sans Serif", "MS Sans Serif", "Microsoft Sans Serif", Tahoma, "Liberation Sans", Arial, sans-serif`;
    const raised = "inset -1px -1px #0a0a0a, inset 1px 1px #ffffff, inset -2px -2px #808080, inset 2px 2px #dfdfdf";
    const pressed = "inset -1px -1px #ffffff, inset 1px 1px #0a0a0a, inset -2px -2px #dfdfdf, inset 2px 2px #808080";
    const sunken = "inset -1px -1px #ffffff, inset 1px 1px #808080, inset -2px -2px #dfdfdf, inset 2px 2px #0a0a0a";
    const thinUp = "inset -1px -1px #808080, inset 1px 1px #ffffff";
    const thinDown = "inset -1px -1px #ffffff, inset 1px 1px #808080";
    return `
:host { all: initial; }
* { box-sizing: border-box; }
.top, .bottom, .dropdown, .dialog {
  font: 11px ${ui}; -webkit-font-smoothing: none; color: #000;
  pointer-events: auto; user-select: none; -webkit-user-select: none; line-height: normal;
}
:host([cursor]) .top, :host([cursor]) .bottom, :host([cursor]) .dropdown, :host([cursor]) .dialog {
  cursor: -webkit-image-set(url("${A.arrow}") 1x, url("${A.arrow2x}") 2x) 0 0, default;
}
:host([cursor]) input { cursor: text; }
button { font: inherit; color: inherit; margin: 0; padding: 0; border: none; background: none; cursor: inherit; }
img { image-rendering: pixelated; display: block; }
u { text-decoration: underline; }

/* ---- top of the window ---- */
.top {
  position: absolute; top: 0; left: 0; right: 0; height: ${W95_FRAME_TOP}px;
  background: #c0c0c0; padding: 3px 3px 0; overflow: hidden;
  box-shadow: inset 1px 1px #dfdfdf, inset 2px 2px #ffffff, inset -1px 0 #0a0a0a, inset -2px 0 #808080;
}
:host([compact]) .top { height: ${W95_FRAME_TOP_COMPACT}px; }
:host([compact]) .menubar, :host([compact]) .toolbar, :host([compact]) .groove.g1 { display: none; }
.titlebar {
  height: 18px; background: #000080; color: #fff; font-weight: bold;
  display: flex; align-items: center; gap: 3px; padding: 0 2px 0 2px;
}
:host([inactive]) .titlebar { background: #808080; color: #c0c0c0; }
.titlebar img { width: 16px; height: 16px; }
.title { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding-top: 1px; }
.tbtns { display: flex; align-items: center; }
.tb {
  width: 16px; height: 14px; background: #c0c0c0; box-shadow: ${raised};
  display: flex; align-items: center; justify-content: center; padding: 1px 0 0 0;
}
.tb:active { box-shadow: ${pressed}; }
.tb:active svg { transform: translate(1px, 1px); }
.tb.close { margin-left: 2px; }
.menubar { height: 20px; margin-top: 1px; display: flex; align-items: center; padding: 0 1px; }
.menu { padding: 2px 6px 3px; }
.menu:hover { box-shadow: ${thinUp}; }
.menu.open { box-shadow: ${thinDown}; padding: 3px 5px 2px 7px; }
.groove { height: 2px; border-top: 1px solid #808080; border-bottom: 1px solid #ffffff; margin: 0 -1px; }
.toolbar { height: 40px; display: flex; align-items: center; gap: 1px; padding: 0 2px; }
.tool {
  min-width: 50px; height: 38px; padding: 2px 4px 1px;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
}
.tool img { width: 20px; height: 20px; }
.tool:hover { box-shadow: ${thinUp}; }
.tool:active { box-shadow: ${thinDown}; }
.tool:active img, .tool:active span { transform: translate(1px, 1px); }
.vsep { width: 2px; height: 34px; border-left: 1px solid #808080; border-right: 1px solid #ffffff; margin: 0 3px; flex: none; }
.throbber {
  margin-left: auto; flex: none; width: 38px; height: 38px; background: #000; box-shadow: ${sunken};
  display: flex; align-items: center; justify-content: center;
}
.globe {
  width: 28px; height: 28px; background: url("${A.throbberStrip}") 0 0 / 448px 28px no-repeat;
  image-rendering: pixelated;
}
:host([loading]) .globe { animation: spin 1.2s steps(16) infinite; }
@keyframes spin { to { background-position: -448px 0; } }
.addressbar { height: 26px; display: flex; align-items: center; gap: 4px; padding: 0 2px; margin-top: 0; }
:host([compact]) .addressbar { margin-top: 1px; }
.lbl { color: #000; padding: 0 2px; }
.field {
  flex: 1; height: 22px; background: #fff; box-shadow: ${sunken};
  display: flex; align-items: center; gap: 3px; padding: 0 3px 0 4px; min-width: 0;
}
.field img { width: 16px; height: 16px; flex: none; }
.field input {
  flex: 1; min-width: 0; border: none; outline: none; background: transparent; padding: 0;
  font: 11px ${ui}; -webkit-font-smoothing: none; color: #000; user-select: text;
}
.field input::selection { background: #000080; color: #fff; }
.go {
  height: 22px; padding: 0 8px 0 6px; background: #c0c0c0; box-shadow: ${raised};
  display: flex; align-items: center; gap: 4px;
}
.go:active { box-shadow: ${pressed}; }

/* ---- status bar ---- */
.bottom {
  position: absolute; bottom: 0; left: 0; right: 0; height: ${W95_FRAME_BOTTOM}px;
  background: #c0c0c0; display: flex; gap: 2px; padding: 2px 2px 2px;
  box-shadow: inset 0 1px #ffffff;
}
.seg {
  height: 18px; box-shadow: ${thinDown}; display: flex; align-items: center; gap: 4px;
  padding: 0 4px; white-space: nowrap; overflow: hidden; min-width: 0;
}
.seg img { width: 16px; height: 16px; flex: none; }
.status { flex: 1; }
.stext { overflow: hidden; text-overflow: ellipsis; flex: 1; min-width: 0; white-space: nowrap; }
.stext.scroll { text-overflow: clip; }
.stext.scroll span { display: inline-block; padding-left: 100%; animation: marquee 22s linear infinite; }
@keyframes marquee { to { transform: translateX(-100%); } }
.progress { width: 140px; flex: none; padding: 3px; }
.bar {
  height: 12px; width: 0;
  background: repeating-linear-gradient(90deg, #000080 0 7px, transparent 7px 9px);
}
:host([loading]) .bar { animation: fill 6s cubic-bezier(.1,.7,.3,1) forwards; }
.bar.done { width: 100%; transition: width .2s; }
@keyframes fill { from { width: 0; } to { width: 92%; } }
.zone { width: 130px; flex: none; }

/* ---- drop-down menus ---- */
.dropdown {
  position: absolute; min-width: 170px; background: #c0c0c0; padding: 3px;
  box-shadow: inset -1px -1px #0a0a0a, inset 1px 1px #dfdfdf, inset -2px -2px #808080, inset 2px 2px #ffffff;
}
.mi { display: flex; align-items: center; height: 18px; padding: 0 20px 0 20px; white-space: nowrap; position: relative; }
.mi:not(.dis):hover { background: #000080; color: #fff; }
.mi.dis { color: #808080; text-shadow: 1px 1px 0 #ffffff; }
.mi .chk { position: absolute; left: 6px; top: 6px; display: none; }
.mi.on .chk { display: block; }
.mi:not(.dis):hover .chk svg { fill: #fff; }
.ms { height: 2px; border-top: 1px solid #808080; border-bottom: 1px solid #ffffff; margin: 3px 1px; }

/* ---- about box ---- */
.dialog {
  position: absolute; top: 140px; left: 50%; transform: translateX(-50%); width: 340px;
  background: #c0c0c0; padding: 3px;
  box-shadow: inset -1px -1px #0a0a0a, inset 1px 1px #dfdfdf, inset -2px -2px #808080, inset 2px 2px #ffffff, 4px 4px 0 rgba(0,0,0,.35);
}
.dialog .body { display: flex; gap: 14px; padding: 14px 10px 8px; }
.dialog .body img { width: 32px; height: 32px; }
.dialog p { margin: 0 0 8px; font-size: 11px; line-height: 1.35; }
.dialog .row { display: flex; justify-content: flex-end; padding: 4px 8px 8px; }
.btn { min-width: 75px; height: 23px; background: #c0c0c0; box-shadow: ${raised}; padding: 0 10px; }
.btn:active { box-shadow: ${pressed}; }
.btn:focus-visible { outline: 1px dotted #000; outline-offset: -4px; }
[hidden] { display: none !important; }
:host([probing]) .top, :host([probing]) .bottom, :host([probing]) .dropdown, :host([probing]) .dialog { pointer-events: none !important; }
`;
  }

  function html() {
    const menus = MENU_LABELS.map(([k, a, rest]) => `<div class="menu" data-menu="${k}"><u>${a}</u>${rest}</div>`).join("");
    const tools = TOOLS.map(t => t === "|" ? `<div class="vsep"></div>` :
      `<button class="tool" data-act="${t[0]}" title="${t[1]}"><img src="${A[t[0]]}" alt=""><span>${t[1]}</span></button>`).join("");
    return `
<div class="top">
  <div class="titlebar">
    <img src="${A.app}" alt="">
    <span class="title"></span>
    <div class="tbtns">
      <button class="tb min" title="Compact toolbars">${GLYPH.min}</button>
      <button class="tb max" title="Full toolbars">${GLYPH.max}</button>
      <button class="tb close" title="Close the Web95 frame">${GLYPH.close}</button>
    </div>
  </div>
  <div class="menubar">${menus}</div>
  <div class="groove g1"></div>
  <div class="toolbar">${tools}<div class="throbber"><div class="globe"></div></div></div>
  <div class="groove g1"></div>
  <div class="addressbar">
    <span class="lbl">A<u>d</u>dress</span>
    <div class="field"><img src="${A.page}" alt=""><input class="addr" spellcheck="false" autocomplete="off"></div>
    <button class="go" title="Go">${GLYPH.goArrow}<span>Go</span></button>
  </div>
  <div class="groove"></div>
</div>
<div class="bottom">
  <div class="seg status"><img src="${A.page}" alt=""><span class="stext">Done</span></div>
  <div class="seg progress"><div class="bar"></div></div>
  <div class="seg zone"><img src="${A.globe}" alt=""><span>Internet zone</span></div>
</div>
<div class="dropdown" hidden></div>
<div class="dialog" hidden>
  <div class="titlebar"><span class="title">About Web95</span>
    <div class="tbtns"><button class="tb close dclose" title="Close">${GLYPH.close}</button></div></div>
  <div class="body">
    <img src="${A.app}" alt="">
    <div>
      <p><b>Web95</b> &nbsp;Version 0.3.1</p>
      <p>Browse the modern web like it's 1995. All of today's websites, none of today's rounded corners.</p>
      <p>Alt+Shift+9 switches Web95 on and off.<br>Go &gt; This Site in 1996 opens the Wayback Machine.<br>View &gt; GeoCities Mode for the full homepage experience.</p>
    </div>
  </div>
  <div class="row"><button class="btn dok">OK</button></div>
</div>`;
  }

  function mount() {
    if (mounted) return;
    host = document.createElement("web95-frame");
    host.setAttribute("style", "all:initial !important; position:fixed !important; inset:0 !important; " +
      "z-index:2147483647 !important; pointer-events:none !important; display:block !important;");
    shadow = host.attachShadow({ mode: "closed" });
    shadow.innerHTML = `<style>${css()}</style>${html()}`;
    const q = s => shadow.querySelector(s);
    $ = {
      title: q(".top .title"), addr: q(".addr"), stext: q(".stext"), bar: q(".bar"),
      dropdown: q(".dropdown"), dialog: q(".dialog"), menubar: q(".menubar"),
    };
    wire();
    mounted = true;
    document.body.appendChild(host);
    refreshLocation(true);
  }

  // ---------------------------------------------------------------- behaviour
  function act(name, extra = {}) {
    closeMenu();
    switch (name) {
      case "back": history.back(); break;
      case "forward": history.forward(); break;
      case "stop": window.stop(); setLoading(false); break;
      case "refresh": setLoading(true, "Opening page " + location.href + "..."); location.reload(); break;
      case "home": go(settings.home || "https://web.archive.org/web/1998/http://www.yahoo.com/"); break;
      case "search": $.addr.focus(); $.addr.select(); setStatus("Type a web address or search words, then press Enter."); break;
      case "favorites": toggleMenu("favorites", shadow.querySelector('[data-act="favorites"]')); return;
      case "history": chrome.runtime.sendMessage({ type: "openHistory" }); break;
      case "print": window.print(); break;
      case "newWindow": chrome.runtime.sendMessage({ type: "newWindow", url: location.href }); break;
      case "turnOff": hooks.save({ enabled: false }); break;
      case "closeFrame": hooks.save({ frame: false }); break;
      case "copy": document.execCommand("copy"); break;
      case "selectAll": document.execCommand("selectAll"); break;
      case "fullscreen":
        if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {});
        break;
      case "wayback": go(`https://web.archive.org/web/${extra.year}/${location.hostname}/`); break;
      case "options": chrome.runtime.sendMessage({ type: "openOptions" }); break;
      case "toggleModem":
        if (settings.modem && settings.modem !== "off") hooks.save({ modem: "off", modemLast: settings.modem });
        else hooks.save({ modem: settings.modemLast || "28k" });
        break;
      case "about": $.dialog.hidden = false; shadow.querySelector(".dok").focus(); break;
    }
  }

  function go(raw) {
    const text = String(raw || "").trim();
    if (!text) return;
    let url = null;
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) url = text;
    else if (!/\s/.test(text) && /^[^.\s]+(\.[^.\s]+)+(:\d+)?(\/.*)?$/.test(text)) url = "https://" + text;
    else if (/^localhost(:\d+)?(\/.*)?$/i.test(text)) url = "http://" + text;
    setLoading(true, "Website found. Waiting for reply...");
    if (url) location.href = url;
    else chrome.runtime.sendMessage({ type: "search", text });
  }

  function wire() {
    const top = shadow.querySelector(".top");
    // keep page text selection when clicking our chrome (so Edit > Copy works)
    shadow.addEventListener("mousedown", e => { if (!e.target.closest("input")) e.preventDefault(); });

    top.addEventListener("click", e => {
      const tool = e.target.closest(".tool");
      if (tool) return act(tool.dataset.act);
      const menu = e.target.closest(".menu");
      if (menu) return toggleMenu(menu.dataset.menu, menu);
      if (e.target.closest(".tb.min")) return hooks.save({ compact: true });
      if (e.target.closest(".tb.max")) return hooks.save({ compact: false });
      if (e.target.closest(".tb.close")) return hooks.save({ frame: false });
      if (e.target.closest(".go")) return go($.addr.value);
    });
    top.addEventListener("mouseover", e => {
      const menu = e.target.closest(".menu");
      if (menu && openMenu && openMenu !== menu.dataset.menu) toggleMenu(menu.dataset.menu, menu);
      const tool = e.target.closest(".tool");
      if (tool) setStatus(tool.title);
    });
    top.addEventListener("mouseout", e => { if (e.target.closest(".tool")) setStatus(null); });

    $.addr.addEventListener("keydown", e => {
      if (e.key === "Enter") { e.preventDefault(); go($.addr.value); }
      if (e.key === "Escape") { $.addr.value = location.href; $.addr.blur(); }
      e.stopPropagation(); // don't trigger the page's keyboard shortcuts while typing
    });
    $.addr.addEventListener("keyup", e => e.stopPropagation());
    $.addr.addEventListener("keypress", e => e.stopPropagation());
    $.addr.addEventListener("focus", () => setTimeout(() => $.addr.select(), 0));
    $.addr.addEventListener("blur", () => setStatus(null));

    $.dropdown.addEventListener("click", e => {
      const mi = e.target.closest(".mi");
      if (!mi || mi.classList.contains("dis")) return;
      const item = mi._item;
      if (item.url) { closeMenu(); return go(item.url); }
      if (item.setting) {
        closeMenu();
        const cur = settings[item.setting];
        if (item.value !== undefined) hooks.save({ [item.setting]: cur === item.value ? item.off : item.value });
        else hooks.save({ [item.setting]: !cur });
        return;
      }
      act(item.action, item);
    });
    $.dropdown.addEventListener("mouseover", e => {
      const mi = e.target.closest(".mi");
      if (mi && mi._item) setStatus(mi._item.url || null);
    });

    shadow.querySelector(".dclose").addEventListener("click", () => { $.dialog.hidden = true; });
    shadow.querySelector(".dok").addEventListener("click", () => { $.dialog.hidden = true; });

    // close menus when clicking anywhere on the page
    document.addEventListener("mousedown", e => { if (openMenu && e.target !== host) closeMenu(); }, true);
    document.addEventListener("keydown", e => { if (e.key === "Escape") { closeMenu(); $.dialog.hidden = true; } }, true);

    // status bar shows where links go, like 1996
    document.addEventListener("mouseover", e => {
      const a = e.target.closest && e.target.closest("a[href]");
      if (a && a.href && !a.href.startsWith("javascript:")) setStatus(a.href);
    }, true);
    document.addEventListener("mouseout", e => {
      const a = e.target.closest && e.target.closest("a[href]");
      if (a && !(e.relatedTarget && a.contains(e.relatedTarget))) setStatus(null);
    }, true);

    // window focus → active / inactive title bar
    window.addEventListener("blur", () => host.toggleAttribute("inactive", true));
    window.addEventListener("focus", () => host.toggleAttribute("inactive", false));

    // loading indicator
    if (document.readyState !== "complete") {
      setLoading(true, "Opening page " + location.href + "...");
      window.addEventListener("load", () => setLoading(false), { once: true });
    }
    if (window.navigation && navigation.addEventListener) {
      navigation.addEventListener("navigate", e => {
        if (e.hashChange || !e.destination) return;
        // apps like Google Maps quietly rewrite the address as you pan: that isn't a page load
        if (e.navigationType === "replace" && e.destination.sameDocument) return;
        setLoading(true, "Website found. Waiting for reply...");
      });
      navigation.addEventListener("navigatesuccess", () => { setLoading(false); refreshLocation(); });
      navigation.addEventListener("navigateerror", () => setLoading(false));
    }
    window.addEventListener("pageshow", e => { if (e.persisted) setLoading(false); });
    setInterval(() => {
      refreshLocation();
      // some apps wipe <body>; put the frame back if that happens
      if (host.style.display !== "none" && !host.isConnected && document.body) document.body.appendChild(host);
    }, 800);
  }

  function toggleMenu(name, anchor) {
    if (openMenu === name) return closeMenu();
    closeMenu();
    const items = MENUS[name];
    if (!items) return;
    $.dropdown.innerHTML = "";
    for (const it of items) {
      if (it === "-") { const s = document.createElement("div"); s.className = "ms"; $.dropdown.appendChild(s); continue; }
      const mi = document.createElement("div");
      mi.className = "mi" + (it.disabled ? " dis" : "");
      mi._item = it;
      const checked = it.checked ? it.checked(settings) :
        it.setting && (it.value !== undefined ? settings[it.setting] === it.value : !!settings[it.setting]);
      if (checked) mi.classList.add("on");
      mi.innerHTML = `<span class="chk">${GLYPH.tick}</span>`;
      mi.appendChild(document.createTextNode(it.label));
      $.dropdown.appendChild(mi);
    }
    const r = anchor.getBoundingClientRect();
    $.dropdown.style.left = Math.min(r.left, window.innerWidth - 200) + "px";
    $.dropdown.style.top = r.bottom + "px";
    $.dropdown.hidden = false;
    openMenu = name;
    shadow.querySelectorAll(".menu").forEach(m => m.classList.toggle("open", m.dataset.menu === name));
  }
  function closeMenu() {
    if (!mounted) return;
    openMenu = null;
    $.dropdown.hidden = true;
    shadow.querySelectorAll(".menu.open").forEach(m => m.classList.remove("open"));
  }

  let activity = null; // { text, fraction } while pictures are "downloading"
  let scrollMsg = "";

  function showText(t) {
    $.stext.classList.remove("scroll");
    $.stext.textContent = t;
  }
  function geoMessage() {
    const t = (document.title || location.hostname).trim().slice(0, 48);
    return `*~*~* Welcome to ${t}!!! *~*~* Thanks for stopping by :-) *~*~* Don't forget to sign my guestbook! ` +
      `*~*~* Best viewed in Netscape Navigator at 800x600 *~*~*`;
  }
  function setStatus(text) {
    if (!mounted) return;
    if (text) return showText(text);
    if (loading) return showText(idleText);
    if (activity) return showText(activity.text);
    if (settings.theme === "geocities") {
      const msg = geoMessage();
      if (!$.stext.classList.contains("scroll") || msg !== scrollMsg) {
        scrollMsg = msg;
        $.stext.classList.add("scroll");
        $.stext.innerHTML = "";
        const span = document.createElement("span");
        span.textContent = msg;
        $.stext.appendChild(span);
      }
      return;
    }
    showText("Done");
  }
  function busy() {
    host.toggleAttribute("loading", loading || !!activity);
    if (!loading && activity) {
      $.bar.classList.remove("done");
      $.bar.style.animation = "none";
      $.bar.style.width = Math.round(Math.min(1, activity.fraction) * 100) + "%";
    } else if (!loading) {
      $.bar.style.animation = "";
    }
  }
  function setLoading(on, text) {
    if (!mounted) { loading = on; return; }
    loading = on;
    if (on) {
      $.bar.classList.remove("done");
      $.bar.style.animation = "";
      $.bar.style.width = "";
      idleText = text || "Opening page...";
    } else {
      $.bar.classList.add("done");
      setTimeout(() => { if (!loading && !activity) { $.bar.classList.remove("done"); $.bar.style.width = "0"; } }, 400);
      idleText = "Done";
    }
    busy();
    setStatus(null);
  }
  function setActivity(text, fraction = 0) {
    if (!mounted) return;
    const was = !!activity;
    activity = text ? { text, fraction } : null;
    busy();
    if (!activity && was && !loading) {
      $.bar.classList.add("done");
      setTimeout(() => { if (!loading && !activity) { $.bar.classList.remove("done"); $.bar.style.width = "0"; } }, 400);
    }
    setStatus(null);
  }

  let lastHref = "", lastTitle = null;
  function refreshLocation(force) {
    if (!mounted) return;
    const t = document.title || location.hostname || location.href;
    if (force || t !== lastTitle) {
      lastTitle = t;
      $.title.textContent = `${t} - Web95`;
      setStatus(null);
    }
    if (force || location.href !== lastHref) {
      lastHref = location.href;
      if (shadow.activeElement !== $.addr) $.addr.value = location.href;
    }
  }

  // ---------------------------------------------------------------- public
  function set(on, s, h) {
    settings = s;
    hooks = h;
    if (!on) {
      if (host) host.style.setProperty("display", "none", "important");
      return;
    }
    const show = () => {
      mount();
      host.style.setProperty("display", "block", "important");
      host.toggleAttribute("compact", !!s.compact);
      host.toggleAttribute("cursor", !!s.cursor);
      busy();
      setStatus(null);
      if (!host.isConnected && document.body) document.body.appendChild(host);
    };
    w95WhenBody(show);
  }

  function isHost(el) { return el === host; }
  // let hit-testing see through the frame for a moment (used to find headers hidden under it)
  function setProbing(on) { if (host) host.toggleAttribute("probing", on); }

  return { set, isHost, setProbing, setActivity };
})();
