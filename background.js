// Copyright (C) 2026 Hannibal Specktor
// SPDX-License-Identifier: GPL-3.0-only

function storageKey(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return `volume:${parsed.origin}`;
  } catch {
    return null;
  }
}

browser.runtime.onMessage.addListener(async (message, sender) => {
  if (message?.type === "get-volume" && sender.tab?.url) {
    const key = storageKey(sender.tab.url);
    if (!key) return { volume: 1 };
    const values = await browser.storage.local.get(key);
    return { volume: values[key] ?? 1 };
  }

  if (message?.type === "read-tab-volume" && Number.isInteger(message.tabId)) {
    const tab = await browser.tabs.get(message.tabId);
    const key = storageKey(tab.url);
    if (!key) return { volume: 1, supported: false };
    const values = await browser.storage.local.get(key);
    return { volume: values[key] ?? 1, supported: true };
  }

  if (message?.type === "set-tab-volume" &&
      Number.isInteger(message.tabId) &&
      Number.isFinite(message.volume)) {
    const tab = await browser.tabs.get(message.tabId);
    const key = storageKey(tab.url);
    if (!key) return { supported: false };

    const volume = Math.min(5, Math.max(0, message.volume));
    await browser.storage.local.set({ [key]: volume });
    try {
      await browser.tabs.sendMessage(message.tabId, {
        type: "set-volume",
        volume
      });
    } catch {
      // The page may be navigating or may not have a content script.
    }
    return { supported: true };
  }
});
