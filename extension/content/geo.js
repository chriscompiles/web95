// Web95 — GeoCities mode extras: sparkly mouse trail, an under-construction sign
// and a hit counter. Lives in its own closed shadow root, above the page.

const W95Geo = (() => {
  const A = W95_ASSETS;
  let host = null, shadow = null, canvas = null, ctx = null, badges = null;
  let mounted = false, on = false, sparkles = false, hiddenThisPage = false, counted = false;
  let particles = [], raf = 0, lastSpawn = 0;
  const COLOURS = ["#ffff00", "#ffffff", "#00ffff", "#ff66ff", "#66ff66", "#ff9900"];
  const reduceMotion = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function css() {
    return `
:host { all: initial; }
canvas { position: absolute; inset: 0; pointer-events: none; }
.badges {
  position: absolute; left: 18px; bottom: var(--bottom, 12px); pointer-events: auto;
  display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 6px 6px 4px;
  font: 13px "Times New Roman", Times, "Liberation Serif", serif; color: #fff; text-align: center;
  user-select: none; -webkit-user-select: none;
}
:host([sky]) .badges { color: #000; }
.uc {
  width: 176px; height: 62px; image-rendering: pixelated;
  background: url("${A.construction}") 0 0 / 704px 62px no-repeat;
  animation: march .6s steps(4) infinite;
}
@keyframes march { to { background-position: -704px 0; } }
.digits { display: flex; justify-content: center; border: 2px ridge #c0c0c0; }
.digits span {
  width: 18px; height: 26px; image-rendering: pixelated;
  background: url("${A.digits}") 0 0 / 180px 26px no-repeat;
}
.x {
  position: absolute; top: -4px; right: -6px; width: 16px; height: 14px; padding: 0; border: none;
  background: #c0c0c0; font: bold 11px Arial, sans-serif; line-height: 12px; color: #000; cursor: pointer;
  box-shadow: inset -1px -1px #0a0a0a, inset 1px 1px #ffffff, inset -2px -2px #808080, inset 2px 2px #dfdfdf;
}
.x:active { box-shadow: inset -1px -1px #ffffff, inset 1px 1px #0a0a0a, inset -2px -2px #dfdfdf, inset 2px 2px #808080; }
[hidden] { display: none !important; }
`;
  }

  function mount() {
    if (mounted) return;
    host = document.createElement("web95-geo");
    host.setAttribute("style", "all:initial !important; position:fixed !important; inset:0 !important; " +
      "z-index:2147483646 !important; pointer-events:none !important; display:block !important;");
    shadow = host.attachShadow({ mode: "closed" });
    shadow.innerHTML = `<style>${css()}</style>
      <canvas></canvas>
      <div class="badges" hidden>
        <button class="x" title="Hide until the next page">×</button>
        <div class="uc" role="img" aria-label="Under construction"></div>
        <div>You are visitor number</div>
        <div class="digits" role="img"></div>
      </div>`;
    canvas = shadow.querySelector("canvas");
    ctx = canvas.getContext("2d");
    badges = shadow.querySelector(".badges");
    shadow.querySelector(".x").addEventListener("click", () => { hiddenThisPage = true; badges.hidden = true; });
    window.addEventListener("resize", size);
    size();
    mounted = true;
    document.body.appendChild(host);
  }

  // ------------------------------------------------------------- hit counter
  function count() {
    if (counted) return;
    counted = true;
    const key = location.hostname || "file";
    chrome.storage.local.get({ visits: {} }, ({ visits }) => {
      visits[key] = (visits[key] || 0) + 1;
      chrome.storage.local.set({ visits });
      const digits = String(Math.min(9999999, visits[key])).padStart(7, "0");
      const box = shadow.querySelector(".digits");
      box.innerHTML = "";
      box.setAttribute("aria-label", "Visitor number " + Number(digits));
      for (const d of digits) {
        const s = document.createElement("span");
        s.style.backgroundPosition = `-${Number(d) * 18}px 0`;
        box.appendChild(s);
      }
    });
  }

  // ------------------------------------------------------------- sparkles
  function size() {
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
    canvas.style.width = innerWidth + "px";
    canvas.style.height = innerHeight + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function onMove(e) {
    const now = performance.now();
    if (now - lastSpawn < 24) return;
    lastSpawn = now;
    for (let i = 0; i < 2; i++) {
      particles.push({
        x: e.clientX + (Math.random() - 0.5) * 10, y: e.clientY + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 0.06, vy: Math.random() * 0.05 + 0.02,
        born: now, life: 550 + Math.random() * 450,
        c: COLOURS[(Math.random() * COLOURS.length) | 0], big: Math.random() < 0.35,
      });
    }
    if (particles.length > 160) particles.splice(0, particles.length - 160);
    if (!raf) raf = requestAnimationFrame(draw);
  }

  function draw(now) {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    particles = particles.filter(p => now - p.born < p.life);
    for (const p of particles) {
      const age = now - p.born, k = age / p.life;
      const x = Math.round(p.x + p.vx * age), y = Math.round(p.y + p.vy * age);
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = p.c;
      const s = 2; // one "pixel" of the sparkle, in CSS px
      ctx.fillRect(x, y, s, s);
      if (p.big && k < 0.7) {
        ctx.fillRect(x - s, y, s, s); ctx.fillRect(x + s, y, s, s);
        ctx.fillRect(x, y - s, s, s); ctx.fillRect(x, y + s, s, s);
      }
    }
    ctx.globalAlpha = 1;
    raf = particles.length ? requestAnimationFrame(draw) : 0;
  }

  function setSparkles(want) {
    want = want && !reduceMotion;
    if (want === sparkles) return;
    sparkles = want;
    if (want) document.addEventListener("mousemove", onMove, { passive: true, capture: true });
    else {
      document.removeEventListener("mousemove", onMove, { capture: true });
      particles = [];
      if (ctx) ctx.clearRect(0, 0, innerWidth, innerHeight);
    }
  }

  // ------------------------------------------------------------- public
  function set(enable, s, frameOn) {
    on = enable;
    if (!on) {
      setSparkles(false);
      if (host) host.style.setProperty("display", "none", "important");
      return;
    }
    w95WhenBody(() => {
      if (!on) return;
      mount();
      host.style.setProperty("display", "block", "important");
      if (!host.isConnected) document.body.appendChild(host);
      host.toggleAttribute("sky", s.geoTile === "sky");
      badges.style.setProperty("--bottom", (frameOn ? W95_FRAME_BOTTOM + 12 : 12) + "px");
      badges.hidden = !s.geoBadges || hiddenThisPage;
      if (s.geoBadges) count();
      setSparkles(!!s.geoSparkles);
    });
  }

  return { set };
})();
