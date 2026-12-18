// Web95 — background service worker: keyboard shortcut and a few browser-level actions.

chrome.commands.onCommand.addListener(async command => {
  if (command !== "toggle-web95") return;
  const { enabled = true } = await chrome.storage.sync.get("enabled");
  await chrome.storage.sync.set({ enabled: !enabled });
});

chrome.runtime.onMessage.addListener((msg, sender) => {
  const tabId = sender.tab && sender.tab.id;
  switch (msg && msg.type) {
    case "search":
      chrome.search.query({ text: msg.text, tabId });
      break;
    case "openHistory":
      chrome.tabs.create({ url: "chrome://history", index: sender.tab ? sender.tab.index + 1 : undefined });
      break;
    case "newWindow":
      chrome.windows.create({ url: msg.url });
      break;
    case "openOptions":
      chrome.runtime.openOptionsPage();
      break;
  }
});

// keep the toolbar badge honest
async function updateBadge() {
  const { enabled = true } = await chrome.storage.sync.get("enabled");
  chrome.action.setBadgeText({ text: enabled ? "" : "off" });
  chrome.action.setBadgeBackgroundColor({ color: "#808080" });
}
chrome.storage.onChanged.addListener(updateBadge);
chrome.runtime.onStartup.addListener(updateBadge);
chrome.runtime.onInstalled.addListener(updateBadge);
