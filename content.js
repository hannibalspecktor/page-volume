// Copyright (C) 2026 Hannibal Specktor
// SPDX-License-Identifier: GPL-3.0-only

let volume = 1;
let equalizer = { bass: 0, mid: 0, treble: 0 };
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
      const bassFilter = context.createBiquadFilter();
      bassFilter.type = "lowshelf";
      bassFilter.frequency.value = 250;
      const midFilter = context.createBiquadFilter();
      midFilter.type = "peaking";
      midFilter.frequency.value = 1000;
      midFilter.Q.value = 1;
      const trebleFilter = context.createBiquadFilter();
      trebleFilter.type = "highshelf";
      trebleFilter.frequency.value = 4000;
      const gainNode = context.createGain();
      source.connect(bassFilter);
      bassFilter.connect(midFilter);
      midFilter.connect(trebleFilter);
      trebleFilter.connect(gainNode);
      gainNode.connect(context.destination);
      nodes = { bassFilter, midFilter, trebleFilter, gainNode };
      mediaNodes.set(element, nodes);
    } catch (error) {
      console.warn("Page Volume: Audio konnte nicht verstärkt werden.", error);
      element.volume = Math.min(gain, 1);
      return;
    }
  }
  applyEqualizerToNodes(nodes);
  nodes.gainNode.gain.value = gain;
}

function applyEqualizerToNodes(nodes) {
  nodes.bassFilter.gain.value = equalizer.bass;
  nodes.midFilter.gain.value = equalizer.mid;
  nodes.trebleFilter.gain.value = equalizer.treble;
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

function setEqualizer(value) {
  const clamp = number => Math.min(12, Math.max(-12, number));
  equalizer = {
    bass: Number.isFinite(value?.bass) ? clamp(value.bass) : 0,
    mid: Number.isFinite(value?.mid) ? clamp(value.mid) : 0,
    treble: Number.isFinite(value?.treble) ? clamp(value.treble) : 0
  };
  scan(document);
}

browser.runtime.onMessage.addListener(message => {
  if (message?.type === "set-volume" && Number.isFinite(message.volume)) {
    setVolume(message.volume);
  }
  if (message?.type === "set-equalizer" && message.equalizer) {
    setEqualizer(message.equalizer);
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
  if (result?.equalizer) setEqualizer(result.equalizer);
  if (Number.isFinite(result?.volume)) setVolume(result.volume);
});

if (document.documentElement) scan(document);
