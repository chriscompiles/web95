// Web95 — settings window
const A = W95_ASSETS;
const DEFAULTS = {
  enabled: true, frame: true, compact: false, cursor: true, bg: "grey",
  home: "https://web.archive.org/web/1998/http://www.yahoo.com/", disabledSites: [],
  theme: "classic", geoTile: "stars", geoSparkles: true, geoBadges: true, modem: "off", modemLast: "28k",
};

const closeGlyph = "data:image/svg+xml," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="7" shape-rendering="crispEdges">' +
  ["##....##", ".##..##.", "..####..", "...##...", "..####..", ".##..##.", "##....##"]
    .map((row, y) => [...row].map((c, x) => c === "#" ? `<rect x="${x}" y="${y}" width="1" height="1"/>` : "").join("")).join("") +
  "</svg>");

const rootStyle = document.documentElement.style;
rootStyle.setProperty("--check-on", `url("${A.check}")`);
rootStyle.setProperty("--check-off", `url("${A.checkOff}")`);
rootStyle.setProperty("--radio-on", `url("${A.radio}")`);
rootStyle.setProperty("--radio-off", `url("${A.radioOff}")`);
rootStyle.setProperty("--close-glyph", `url("${closeGlyph}")`);
rootStyle.setProperty("--btn-down", `url("${A.btnDown}")`);
document.getElementById("appIcon").src = A.app;
document.getElementById("heroIcon").src = A.app;

const $ = id => document.getElementById(id);
let settings = { ...DEFAULTS };
let currentHost = null;

function render() {
  $("enabled").checked = settings.enabled;
  $("frame").checked = settings.frame;
  $("compact").checked = settings.compact;
  $("cursor").checked = settings.cursor;
  document.querySelectorAll('input[name="bg"]').forEach(r => { r.checked = r.value === settings.bg; });
  $("home").value = settings.home;
  $("siteOff").checked = !!currentHost && settings.disabledSites.includes(currentHost);
  $("siteOff").disabled = !currentHost;
  $("siteOff").closest("label").classList.toggle("dim", !currentHost);
  document.querySelectorAll('input[name="theme"]').forEach(r => { r.checked = r.value === settings.theme; });
  $("geoTile").value = settings.geoTile;
  $("geoSparkles").checked = settings.geoSparkles;
  $("geoBadges").checked = settings.geoBadges;
  $("modem").value = settings.modem;
  const geo = settings.theme === "geocities";
  $("geoBox").classList.toggle("dim", !geo);
  ["geoTile", "geoSparkles", "geoBadges"].forEach(id => { $(id).disabled = !geo; });
  document.querySelectorAll('input[name="bg"]').forEach(r => { r.disabled = geo; r.closest("label").classList.toggle("dim", geo); });
  $("compact").disabled = !settings.frame;
  $("compact").closest("label").classList.toggle("dim", !settings.frame);
  document.body.style.setProperty("--arrow-cursor",
    settings.cursor ? `-webkit-image-set(url("${A.arrow}") 1x, url("${A.arrow2x}") 2x) 0 0, default` : "default");
}

function save(patch) {
  Object.assign(settings, patch);
  chrome.storage.sync.set(patch);
  render();
}

["enabled", "frame", "compact", "cursor"].forEach(k => $(k).addEventListener("change", e => save({ [k]: e.target.checked })));
document.querySelectorAll('input[name="bg"]').forEach(r => r.addEventListener("change", () => save({ bg: r.value })));
$("siteOff").addEventListener("change", e => {
  const list = settings.disabledSites.filter(h => h !== currentHost);
  if (e.target.checked) list.push(currentHost);
  save({ disabledSites: list });
});
$("home").addEventListener("change", e => save({ home: e.target.value.trim() || DEFAULTS.home }));
document.querySelectorAll('input[name="theme"]').forEach(r => r.addEventListener("change", () => save({ theme: r.value })));
$("geoTile").addEventListener("change", e => save({ geoTile: e.target.value }));
["geoSparkles", "geoBadges"].forEach(k => $(k).addEventListener("change", e => save({ [k]: e.target.checked })));
$("modem").addEventListener("change", e => {
  const v = e.target.value;
  save(v === "off" ? { modem: v } : { modem: v, modemLast: v });
});

// tabs
document.querySelectorAll(".tab").forEach(t => t.addEventListener("click", () => {
  document.querySelectorAll(".tab").forEach(x => x.classList.toggle("active", x === t));
  $("tab-general").hidden = t.dataset.tab !== "general";
  $("tab-effects").hidden = t.dataset.tab !== "effects";
}));
$("okBtn").addEventListener("click", () => window.close());
$("closeBtn").addEventListener("click", () => window.close());

chrome.storage.sync.get(DEFAULTS, s => {
  settings = { ...DEFAULTS, ...s };
  chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
    try {
      const u = new URL(tabs[0].url);
      if (u.protocol === "http:" || u.protocol === "https:") currentHost = u.hostname;
    } catch (_) {}
    $("host").textContent = currentHost || "this site";
    render();
  });
});
