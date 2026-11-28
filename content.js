// Copyright (C) 2026 Hannibal Specktor
// SPDX-License-Identifier: GPL-3.0-only

let volume = 1;
let audioContext;
const mediaNodes = new WeakMap();

function getAudioContext() {
  if (!audioContext) {
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) return null;
    audioContext = new AudioContextConstructor();
  }
  return audioContext;
}

function applyVolume(element, gain) {
  let nodes = mediaNodes.get(element);
  if (!nodes) {
    const context = getAudioContext();
    if (!context) {
      element.volume = Math.min(gain, 1);
      return;
    }
    try {
      const source = context.createMediaElementSource(element);
      const gainNode = context.createGain();
      source.connect(gainNode);
      gainNode.connect(context.destination);
      nodes = { gainNode };
      mediaNodes.set(element, nodes);
    } catch (error) {
      console.warn("Page Volume: Audio konnte nicht verstärkt werden.", error);
      element.volume = Math.min(gain, 1);
      return;
    }
  }
  nodes.gainNode.gain.value = gain;
}

function processMedia(element) {
  applyVolume(element, volume);
}

function scan(root) {
  if (root instanceof HTMLMediaElement) processMedia(root);
  if (root.querySelectorAll) {
    root.querySelectorAll("audio, video").forEach(processMedia);
  }
}

function setVolume(value) {
  volume = Math.min(5, Math.max(0, value));
  scan(document);
}

browser.runtime.onMessage.addListener(message => {
  if (message?.type === "set-volume" && Number.isFinite(message.volume)) {
    setVolume(message.volume);
  }
});

const observer = new MutationObserver(records => {
  for (const record of records) {
    record.addedNodes.forEach(scan);
  }
});
observer.observe(document, { childList: true, subtree: true });

document.addEventListener("pointerdown", () => audioContext?.resume(), true);
document.addEventListener("keydown", () => audioContext?.resume(), true);
document.addEventListener("play", () => audioContext?.resume(), true);

browser.runtime.sendMessage({ type: "get-volume" }).then(result => {
  if (Number.isFinite(result?.volume)) setVolume(result.volume);
});

if (document.documentElement) scan(document);
