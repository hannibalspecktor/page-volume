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

function equalizerKey(url) {
  const key = storageKey(url);
  return key ? key.replace(/^volume:/, "equalizer:") : null;
}

function lastVolumeKey(url) {
  const key = storageKey(url);
  return key ? key.replace(/^volume:/, "last-volume:") : null;
}

function normalizeEqualizer(value) {
  const clamp = number => Math.min(12, Math.max(-12, number));
  return {
    bass: Number.isFinite(value?.bass) ? clamp(value.bass) : 0,
    mid: Number.isFinite(value?.mid) ? clamp(value.mid) : 0,
    treble: Number.isFinite(value?.treble) ? clamp(value.treble) : 0
  };
}

browser.runtime.onMessage.addListener(async (message, sender) => {
  if (message?.type === "get-volume" && sender.tab?.url) {
    const key = storageKey(sender.tab.url);
    if (!key) return { volume: 1 };
    const eqKey = equalizerKey(sender.tab.url);
    const values = await browser.storage.local.get([key, eqKey]);
    return {
      volume: values[key] ?? 1,
      equalizer: normalizeEqualizer(values[eqKey])
    };
  }

  if (message?.type === "read-tab-volume" && Number.isInteger(message.tabId)) {
    const tab = await browser.tabs.get(message.tabId);
    const key = storageKey(tab.url);
    if (!key) return { volume: 1, supported: false };
    const eqKey = equalizerKey(tab.url);
    const previousVolumeKey = lastVolumeKey(tab.url);
    const values = await browser.storage.local.get([key, eqKey, previousVolumeKey]);
    const volume = values[key] ?? 1;
    return {
      volume,
      lastVolume: volume > 0 ? volume : values[previousVolumeKey] ?? 1,
      equalizer: normalizeEqualizer(values[eqKey]),
      supported: true
    };
  }

  if (message?.type === "set-tab-volume" &&
      Number.isInteger(message.tabId) &&
      Number.isFinite(message.volume)) {
    const tab = await browser.tabs.get(message.tabId);
    const key = storageKey(tab.url);
    if (!key) return { supported: false };

    const volume = Math.min(5, Math.max(0, message.volume));
    const previousVolumeKey = lastVolumeKey(tab.url);
    const values = { [key]: volume };
    if (volume > 0) {
      values[previousVolumeKey] = volume;
    } else if (Number.isFinite(message.lastVolume) && message.lastVolume > 0) {
      values[previousVolumeKey] = Math.min(5, message.lastVolume);
    }
    await browser.storage.local.set(values);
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

  if (message?.type === "set-tab-equalizer" &&
      Number.isInteger(message.tabId) &&
      message.equalizer &&
      typeof message.equalizer === "object") {
    const tab = await browser.tabs.get(message.tabId);
    const key = equalizerKey(tab.url);
    if (!key) return { supported: false };

    const equalizer = normalizeEqualizer(message.equalizer);
    await browser.storage.local.set({ [key]: equalizer });
    try {
      await browser.tabs.sendMessage(message.tabId, {
        type: "set-equalizer",
        equalizer
      });
    } catch {
      // The page may be navigating or may not have a content script.
    }
    return { supported: true };
  }
});
