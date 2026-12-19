// Web95 — content script: reads settings, flattens backgrounds, keeps fixed headers
// clear of the frame, and shows/hides the retro browser window.

(() => {
  if (window.top !== window) return;

  const root = document.documentElement;
  const host = location.hostname;
  const DEFAULTS = {
    enabled: true,
    frame: true,
    compact: false,
    cursor: true,
    bg: "grey",
    home: "https://web.archive.org/web/1998/http://www.yahoo.com/",
    disabledSites: [],
    theme: "classic",        // "classic" | "geocities"
    geoTile: "stars",        // "stars" | "sky"
    geoSparkles: true,
    geoBadges: true,
    modem: "off",            // "off" | "56k" | "28k" | "14k"
    modemLast: "28k",
  };
  let settings = { ...DEFAULTS };

  // ------------------------------------------------------------------ colours
  function parseColor(str) {
    const m = str && str.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  }
  function luminance(r, g, b) {
    const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  }
  // Snap to the 216-colour web-safe palette, keeping the hue family
  // (so a mint "success" pill stays green instead of rounding to cyan).
  function hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
    if (!d) return { h: 0, s: 0, l };
    const s = d / (1 - Math.abs(2 * l - 1));
    let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: (h * 60 + 360) % 360, s, l };
  }
  const SAFE = [];
  for (const r of [0, 51, 102, 153, 204, 255]) for (const g of [0, 51, 102, 153, 204, 255]) for (const b of [0, 51, 102, 153, 204, 255])
    SAFE.push({ r, g, b, ...hsl(r, g, b), hex: [r, g, b].map(c => c.toString(16).padStart(2, "0")).join("") });
  const safeCache = new Map();
  function websafe(r, g, b) {
    const key = (r << 16) | (g << 8) | b;
    if (safeCache.has(key)) return safeCache.get(key);
    const me = hsl(r, g, b);
    let best = null, bestD = Infinity;
    for (const c of SAFE) {
      let d = (c.r - r) ** 2 + (c.g - g) ** 2 + (c.b - b) ** 2;
      if (me.s > 0.12) {
        const dh = Math.min(Math.abs(c.h - me.h), 360 - Math.abs(c.h - me.h));
        if (c.s < 0.1 || dh > 28) d += 1e6;
      }
      if (d < bestD) { bestD = d; best = c.hex; }
    }
    safeCache.set(key, best);
    return best;
  }

  const SKIP_TAGS = new Set(["HTML", "BODY", "BUTTON", "SELECT", "OPTION", "IMG", "VIDEO", "HR", "WEB95-GEO",
    "CANVAS", "IFRAME", "PICTURE", "SOURCE", "SCRIPT", "STYLE", "LINK", "META", "NOSCRIPT", "TEMPLATE", "WEB95-FRAME"]);

  // ------------------------------------------------------------------ Painter
  // Walks the page in idle time and maps modern backgrounds onto a 1996 palette:
  // dark or neutral surfaces become the page colour, colourful ones snap to web-safe.
  const Painter = (() => {
    let seen = new WeakSet();
    let queue = [], walker = null, scheduled = false, running = false;
    let childObserver = null, themeObserver = null, styleObserver = null;
    let rechecks = new Set(); // elements whose class/style changed after we looked at them

    const TEXT_TYPES = new Set(["", "text", "search", "email", "password", "url", "tel", "number"]);
    const isGrad = bi => bi && bi !== "none" && bi.includes("gradient(") && !bi.includes("url(");
    // a gradient that goes see-through somewhere is a fade or overlay, never a logo or avatar
    const isFade = bi => /rgba\([^)]*,\s*0(?:\.\d+)?\)/.test(bi) || bi.includes("transparent");

    // Modern search boxes are a styled wrapper with a bare input inside (plus icons).
    // Make the wrapper the sunken Win95 field and the input flat, instead of a box in a box.
    function wrapField(el) {
      if (el.tagName === "INPUT" && !TEXT_TYPES.has((el.getAttribute("type") || "").toLowerCase())) return;
      const ir = el.getBoundingClientRect();
      if (!ir.width || !ir.height) return;
      let n = el.parentElement;
      for (let i = 0; i < 4 && n && n !== document.body; i++, n = n.parentElement) {
        const r = n.getBoundingClientRect();
        if (r.height > ir.height + 30) break; // too tall: a form row or card, not the box itself
        if (r.width < ir.width + 16 || r.height < ir.height) continue;
        const cs = getComputedStyle(n);
        const bc = parseColor(cs.borderTopColor);
        const bordered = parseFloat(cs.borderTopWidth) > 0 && bc && bc.a > 0.2;
        const filled = n.hasAttribute("data-w95bg");
        if ((bordered || filled) && n.querySelector("button, svg, img, [role=button]")) {
          n.setAttribute("data-w95field", "");
          el.setAttribute("data-w95bare", "");
          return;
        }
      }
    }

    function paint(el) {
      if (seen.has(el)) return;
      seen.add(el);
      const tag = el.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return wrapField(el);
      if (el instanceof SVGElement) {
        // icons coloured for a dark theme would vanish on a grey page
        if (tag.toLowerCase() === "svg") {
          const c = parseColor(getComputedStyle(el).color);
          if (c && luminance(c.r, c.g, c.b) > 0.6) el.setAttribute("data-w95ink", "");
        }
        return;
      }
      if (tag === "IMG") return Dialup.track(el);
      if (SKIP_TAGS.has(tag)) return;
      const cs = getComputedStyle(el);
      if (cs.position === "fixed" || cs.position === "sticky") Pinned.add(el);

      const bi = cs.backgroundImage;
      if (isGrad(bi)) {
        // keep little solid gradient blobs (avatars, logo marks); flatten fades and big decorative ones
        const keep = !isFade(bi) && el.offsetWidth * el.offsetHeight < 6400 && !el.textContent.trim();
        if (!keep) el.setAttribute("data-w95grad", "");
      }
      for (const [pseudo, attr] of [["::before", "data-w95grad-b"], ["::after", "data-w95grad-a"]]) {
        const ps = getComputedStyle(el, pseudo);
        if (ps.content !== "none" && ps.content !== "normal" && isGrad(ps.backgroundImage)) el.setAttribute(attr, "");
      }

      // links that are just a logo or icon keep their own colours
      if (tag === "A") {
        const svg = el.querySelector("svg");
        if (svg) {
          const r = el.getBoundingClientRect(), sr = svg.getBoundingClientRect();
          const area = r.width * r.height;
          if (area > 0 && sr.width * sr.height >= 0.45 * area) el.setAttribute("data-w95imglink", "");
        }
      }

      const c = parseColor(cs.backgroundColor);
      if (!c || c.a < 0.5) return;
      const { r, g, b } = c;
      const L = luminance(r, g, b);
      const neutral = Math.max(r, g, b) - Math.min(r, g, b) < 28;
      let target;
      if (neutral) {
        target = "page";
      } else if (L < 0.3) {
        // little coloured bits (status dots, toggles) keep their colour; big dark areas go flat
        const small = el.offsetWidth * el.offsetHeight < 1600;
        target = small && !el.textContent.trim() ? websafe(r, g, b) : "page";
        if (target !== "page") el.setAttribute("data-w95dot", "");
      } else {
        target = websafe(r, g, b);
        if (target === "ffffff") target = "page";
      }
      // floating surfaces (menus, sticky bars, pop-ups) stay solid in GeoCities mode
      if (cs.position === "absolute" || cs.position === "fixed" || cs.position === "sticky") el.setAttribute("data-w95pin", "");
      el.setAttribute("data-w95bg", target);
    }

    function work() {
      scheduled = false;
      if (!running) return;
      const end = performance.now() + 10;
      // elements that changed colour after load (e.g. a theme applied late, or hover states)
      for (const el of rechecks) {
        if (performance.now() >= end) break;
        rechecks.delete(el);
        if (!el.isConnected || el.hasAttribute("data-w95bg")) continue;
        seen.delete(el);
        paint(el);
      }
      while (performance.now() < end) {
        if (!walker) {
          const next = queue.shift();
          if (!next) break;
          if (!next.isConnected) continue;
          paint(next);
          walker = document.createTreeWalker(next, NodeFilter.SHOW_ELEMENT);
        }
        const el = walker.nextNode();
        if (!el) { walker = null; continue; }
        paint(el);
      }
      if (walker || queue.length || rechecks.size) schedule();
      else Pinned.refresh();
    }
    function schedule() {
      if (scheduled) return;
      scheduled = true;
      requestIdleCallback(work, { timeout: 120 });
    }
    function enqueue(node) { queue.push(node); schedule(); }

    function onChildren(list) {
      Pinned.markDirty();
      for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 1) enqueue(n);
    }
    function onStyleChange(list) {
      let added = false;
      for (const m of list) {
        const el = m.target;
        if (el.nodeType === 1 && !el.tagName.startsWith("WEB95-") && seen.has(el) && !el.hasAttribute("data-w95bg")) {
          rechecks.add(el);
          added = true;
        }
      }
      if (rechecks.size > 5000) rechecks = new Set([...rechecks].slice(-5000));
      if (added) schedule();
    }
    function onMutations(list) {
      for (const m of list) {
        if (m.type === "attributes") {
          // the site switched theme (e.g. dark mode class on <html>/<body>) → repaint everything
          if (m.attributeName === "class") {
            const set = v => new Set((v || "").split(/\s+/).filter(c => c && !c.startsWith("web95-")));
            const before = set(m.oldValue), after = set(m.target.getAttribute("class"));
            const changed = [...before].filter(c => !after.has(c)).concat([...after].filter(c => !before.has(c)));
            if (!changed.some(c => /dark|light|theme|night|mode/i.test(c))) continue;
          } else if (m.oldValue === m.target.getAttribute(m.attributeName)) continue;
          repaintAll();
          return;
        }
      }
    }

    function repaintAll() {
      seen = new WeakSet();
      walker = null;
      queue = [];
      rechecks.clear();
      const attrs = ["data-w95bg", "data-w95grad", "data-w95grad-b", "data-w95grad-a", "data-w95imglink", "data-w95ink", "data-w95field", "data-w95bare", "data-w95pin", "data-w95dot"];
      document.querySelectorAll(attrs.map(a => `[${a}]`).join(",")).forEach(el => attrs.forEach(a => el.removeAttribute(a)));
      enqueue(document.body);
    }

    function start() {
      if (running) return;
      running = true;
      w95WhenBody(() => {
        if (!running) return;
        enqueue(document.body);
        // Separate observers on purpose: observing the same node twice with one observer
        // *replaces* its options, which silently switched off watching for new content (v0.3.0 bug).
        childObserver = new MutationObserver(onChildren);
        childObserver.observe(document.body, { childList: true, subtree: true });
        themeObserver = new MutationObserver(onMutations);
        themeObserver.observe(root, { attributes: true, attributeOldValue: true, attributeFilter: ["class", "data-theme", "data-color-mode"] });
        themeObserver.observe(document.body, { attributes: true, attributeOldValue: true, attributeFilter: ["class", "data-theme"] });
        styleObserver = new MutationObserver(onStyleChange);
        styleObserver.observe(document.body, { attributes: true, subtree: true, attributeFilter: ["class", "style"] });
      });
    }
    function stop() {
      running = false;
      for (const o of [childObserver, themeObserver, styleObserver]) if (o) o.disconnect();
      childObserver = themeObserver = styleObserver = null;
      queue = [];
      walker = null;
      rechecks.clear();
    }
    return { start, stop };
  })();

  // ------------------------------------------------------------------ Pinned
  // Fixed headers and sticky bars would hide under the frame, so nudge them down
  // (and bottom-fixed widgets up). Originals are restored when the frame goes away.
  const Pinned = (() => {
    const els = new Set();
    const orig = new Map();
    let T = 0, B = 0;

    function add(el) { els.add(el); }
    function consider() { /* SVG etc. never pinned */ }

    function hasScrollParent(el) {
      for (let p = el.parentElement; p && p !== document.body && p !== root; p = p.parentElement) {
        const o = getComputedStyle(p).overflowY;
        if (o === "auto" || o === "scroll" || o === "overlay") return true;
      }
      return false;
    }

    function setProp(el, prop, px) {
      if (!orig.has(el)) {
        orig.set(el, {
          top: el.style.getPropertyValue("top"), topP: el.style.getPropertyPriority("top"),
          bottom: el.style.getPropertyValue("bottom"), bottomP: el.style.getPropertyPriority("bottom"),
        });
      }
      el.style.setProperty(prop, px + "px", "important");
    }

    // true if an absolutely positioned element is placed against the window itself
    // (no positioned/transformed ancestor), so the space we add above the page doesn't move it
    function againstWindow(el) {
      for (let p = el.parentElement; p && p !== root; p = p.parentElement) {
        const cs = getComputedStyle(p);
        if (cs.position !== "static" || cs.transform !== "none" || cs.filter !== "none" ||
            cs.perspective !== "none" || /paint|layout|strict|content/.test(cs.contain)) return false;
      }
      return true;
    }

    function adjust(el) {
      if (el.tagName.startsWith("WEB95-")) return;
      const cs = getComputedStyle(el);
      const pos = cs.position;
      if (pos === "sticky") {
        const top = parseFloat(cs.top);
        if (T && cs.top !== "auto" && !isNaN(top) && top < T && !hasScrollParent(el)) setProp(el, "top", top + T);
        return;
      }
      if (pos !== "fixed" && pos !== "absolute") return;
      const r = el.getBoundingClientRect();
      if (!r.width && !r.height) return;
      const top = parseFloat(cs.top), bottom = parseFloat(cs.bottom);
      if (pos === "fixed") {
        if (T && !isNaN(top) && top < T && r.top < T && r.bottom > 0) setProp(el, "top", top + T);
        if (B && !isNaN(bottom) && bottom < B && r.bottom > innerHeight - B) setProp(el, "bottom", bottom + B);
      } else {
        // only things sitting in the strip the frame covers at the very top of the document
        if (r.top + scrollY >= T || !againstWindow(el)) return;
        if (T && !isNaN(top) && top < T) setProp(el, "top", top + T);
        const app = root.classList.contains("web95-app");
        if (B && app && !isNaN(bottom) && bottom < B && r.bottom > innerHeight - B) setProp(el, "bottom", bottom + B);
      }
    }

    function refresh() {
      if (!T && !B) return;
      for (const el of els) {
        if (!el.isConnected) { els.delete(el); orig.delete(el); continue; }
        if (!orig.has(el)) adjust(el);
      }
    }

    // look under the frame and status bar for anything pinned there: headers that turned
    // fixed later, and app layouts (like maps) placed against the top of the window
    let dirty = true;
    function markDirty() { dirty = true; }
    function probe() {
      if ((!T && !B) || !document.body) return;
      dirty = false;
      const visited = new Set();
      const xs = [];
      for (let x = 8; x < innerWidth - 40; x += 180) xs.push(x);
      xs.push(innerWidth - 30);
      const ys = T ? [6, Math.round(T * 0.5), T - 6, T + 4] : [];
      if (B) ys.push(innerHeight - B + 6, innerHeight - B - 6);
      W95Frame.setProbing(true);
      try {
        for (const x of xs) for (const y of ys) {
          const el = document.elementFromPoint(x, y);
          if (!el || el.tagName.startsWith("WEB95-")) continue;
          for (let n = el; n && n !== document.body && n !== root; n = n.parentElement) {
            if (els.has(n) || visited.has(n)) break;
            visited.add(n);
            const p = getComputedStyle(n).position;
            if (p === "fixed" || p === "sticky") { els.add(n); break; }
            if (p === "absolute" && T && n.getBoundingClientRect().top + scrollY < T && againstWindow(n)) { els.add(n); break; }
          }
        }
      } finally {
        W95Frame.setProbing(false);
      }
      refresh();
    }

    function restoreAll() {
      for (const [el, o] of orig) {
        if (o.top) el.style.setProperty("top", o.top, o.topP); else el.style.removeProperty("top");
        if (o.bottom) el.style.setProperty("bottom", o.bottom, o.bottomP); else el.style.removeProperty("bottom");
      }
      orig.clear();
    }

    function update(t, b) {
      if (t === T && b === B) return;
      restoreAll();
      T = t; B = b;
      refresh();
      probe();
    }

    let lastProbe = 0;
    window.addEventListener("scroll", () => {
      const now = performance.now();
      if (now - lastProbe > 600) { lastProbe = now; requestAnimationFrame(probe); }
    }, { passive: true, capture: true });
    window.addEventListener("resize", () => { restoreAll(); refresh(); probe(); });
    // only look again when the page has actually changed
    setInterval(() => { if (dirty && !document.hidden) { refresh(); probe(); } }, 2500);

    return { add, consider, refresh, update, probe, markDirty };
  })();

  // ------------------------------------------------------------------ Dial-up pictures
  // Pictures arrive line by line, a couple at a time, at a (playfully sped-up) modem speed.
  // Big ones load like progressive JPEGs: a blurry pass first, then they sharpen.
  const Dialup = (() => {
    // seconds per megapixel on screen, and the longest any one picture may take
    const SPEEDS = { "56k": [5, 4], "28k": [10, 8], "14k": [20, 15] };
    const PARALLEL = 2;
    let speed = null, io = null, queue = [], active = new Map(), total = 0, finished = 0, ticker = null;

    function tiny(img) {
      const r = img.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.width * r.height < 48 * 48;
    }

    function track(img) {
      if (!speed || img.hasAttribute("data-w95dl")) return;
      if (tiny(img)) return img.setAttribute("data-w95dl", "skip");
      img.setAttribute("data-w95dl", "wait");
      io.observe(img);
    }

    function onVisible(entries) {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const img = e.target;
        io.unobserve(img);
        const go = () => enqueue(img);
        if (img.complete && img.naturalWidth) go();
        else {
          img.addEventListener("load", go, { once: true });
          img.addEventListener("error", () => img.setAttribute("data-w95dl", "done"), { once: true });
        }
      }
    }

    function enqueue(img) {
      if (!speed || img.getAttribute("data-w95dl") !== "wait") return;
      queue.push(img);
      total++;
      pump();
    }

    function pump() {
      while (speed && active.size < PARALLEL && queue.length) start(queue.shift());
      report();
    }

    function start(img) {
      if (!img.isConnected) { total--; return; }
      const r = img.getBoundingClientRect();
      const area = r.width * r.height;
      // icons and avatars don't count as pictures
      if (area < 48 * 48) { img.setAttribute("data-w95dl", "skip"); total--; return; }
      const [perMP, max] = SPEEDS[speed];
      const dur = Math.min(max, Math.max(0.6, (area / 1e6) * perMP));
      img.style.setProperty("--w95-dl-dur", dur.toFixed(2) + "s");
      img.style.setProperty("--w95-dl-steps", String(Math.max(6, Math.round(r.height / 6))));
      img.setAttribute("data-w95dl", area > 120000 ? "prog" : "scan");
      const end = () => finish(img);
      img.addEventListener("animationend", end, { once: true });
      active.set(img, { t0: performance.now(), dur: dur * 1000, timer: setTimeout(end, dur * 1000 + 800) });
    }

    function finish(img) {
      const job = active.get(img);
      if (!job) return;
      clearTimeout(job.timer);
      active.delete(img);
      img.setAttribute("data-w95dl", "done");
      finished++;
      pump();
    }

    function report() {
      if (!active.size && !queue.length) {
        clearInterval(ticker); ticker = null;
        total = finished = 0;
        W95Frame.setActivity(null);
        return;
      }
      if (!ticker) ticker = setInterval(report, 250);
      let partial = 0;
      for (const job of active.values()) partial += Math.min(1, (performance.now() - job.t0) / job.dur);
      const n = Math.min(total, finished + 1);
      W95Frame.setActivity(`Downloading picture ${n} of ${total}...`, (finished + partial) / Math.max(1, total));
    }

    function setSpeed(next) {
      next = SPEEDS[next] ? next : null;
      if (next === speed) return;
      speed = next;
      if (!speed) {
        if (io) io.disconnect();
        io = null;
        document.querySelectorAll('img[data-w95dl="wait"], img[data-w95dl="scan"], img[data-w95dl="prog"]')
          .forEach(img => img.removeAttribute("data-w95dl"));
        for (const job of active.values()) clearTimeout(job.timer);
        active.clear(); queue = []; report();
        return;
      }
      if (!io) io = new IntersectionObserver(onVisible, { rootMargin: "0px" });
      // pick up pictures already on the page (the painter may have passed them earlier)
      w95WhenBody(() => document.querySelectorAll("img:not([data-w95dl])").forEach(track));
    }

    return { track, setSpeed };
  })();

  // ------------------------------------------------------------------ app-style pages
  // Pages that lock <html>/<body> to the viewport need to shrink to fit inside the frame.
  function detectAppLayout() {
    if (!document.body) return;
    const oh = getComputedStyle(root).overflowY, ob = getComputedStyle(document.body).overflowY;
    const locked = ["hidden", "clip"].includes(oh) || ["hidden", "clip"].includes(ob);
    root.classList.toggle("web95-app", locked && document.body.scrollHeight <= innerHeight + 4);
  }
  const afterLoad = () => { detectAppLayout(); setTimeout(() => Pinned.probe(), 0); };
  if (document.readyState === "complete") afterLoad();
  else window.addEventListener("load", afterLoad, { once: true });

  // ------------------------------------------------------------------ settings
  function save(patch) { chrome.storage.sync.set(patch); }

  function apply() {
    const on = settings.enabled && !(settings.disabledSites || []).includes(host);
    const frameOn = on && settings.frame;
    root.classList.toggle("web95-off", !on);
    root.classList.toggle("web95-white", settings.bg === "white");
    root.classList.toggle("web95-cursor", on && settings.cursor);
    root.classList.toggle("web95-frame", frameOn);
    root.classList.toggle("web95-compact", frameOn && settings.compact);
    const geo = on && settings.theme === "geocities";
    root.classList.toggle("web95-geo", geo);
    root.classList.toggle("web95-tile-stars", geo && settings.geoTile !== "sky");
    root.classList.toggle("web95-tile-sky", geo && settings.geoTile === "sky");
    const modem = on ? settings.modem : "off";
    root.classList.toggle("web95-dialup", !!modem && modem !== "off");
    if (on) Painter.start(); else Painter.stop();
    W95Frame.set(frameOn, settings, { save });
    W95Geo.set(geo, settings, frameOn);
    Dialup.setSpeed(modem);
    Pinned.update(frameOn ? (settings.compact ? W95_FRAME_TOP_COMPACT : W95_FRAME_TOP) : 0, frameOn ? W95_FRAME_BOTTOM : 0);
  }

  chrome.storage.sync.get(DEFAULTS, s => { settings = { ...DEFAULTS, ...s }; apply(); });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") return;
    for (const k in changes) settings[k] = changes[k].newValue;
    apply();
  });
})();
