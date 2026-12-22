// Copyright (C) 2026 Hannibal Specktor
// SPDX-License-Identifier: GPL-3.0-only

let volume = 1;
let equalizer = { bass: 0, mid: 0, treble: 0 };
let audioContext;
const mediaNodes = new WeakMap();
const observedMedia = new WeakSet();
const encryptedMedia = new WeakSet();
const corsReloads = new WeakMap();

function getAudioContext() {
  if (!audioContext) {
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) return null;
    audioContext = new AudioContextConstructor();
  }
  return audioContext;
}

function resumeAudioContext() {
  if (audioContext?.state === "suspended") {
    audioContext.resume().catch(error => {
      console.warn(browser.i18n.getMessage("audioAmplifyWarning"), error);
    });
  }
}

function primeAudioContext() {
  getAudioContext();
  resumeAudioContext();
}

function applyVolume(element, gain) {
  const nodes = mediaNodes.get(element);
  if (!nodes) {
    element.volume = Math.min(gain, 1);
    return;
  }
  applyEqualizerToNodes(nodes);
  nodes.gainNode.gain.value = gain;
}

function canUseAudioGraph(element) {
  if (!element.currentSrc || encryptedMedia.has(element) || element.mediaKeys) {
    return false;
  }
  try {
    const sourceOrigin = new URL(element.currentSrc, document.baseURI).origin;
    return sourceOrigin === location.origin || element.crossOrigin !== null;
  } catch {
    return false;
  }
}

function restorePlayback(element, state) {
  element.playbackRate = state.playbackRate;
  if (Number.isFinite(state.currentTime) && element.readyState >= 1) {
    try {
      element.currentTime = state.currentTime;
    } catch (error) {
      console.warn(browser.i18n.getMessage("audioAmplifyWarning"), error);
    }
  }
}

function restoreNativePlayback(element, state) {
  element.removeAttribute("crossorigin");
  element.addEventListener("loadedmetadata", () => {
    restorePlayback(element, state);
    if (!state.paused) {
      element.play().catch(error => {
        console.warn(browser.i18n.getMessage("audioAmplifyWarning"), error);
      });
    }
  }, { once: true });
  element.addEventListener("error", () => {
    console.warn(browser.i18n.getMessage("audioAmplifyWarning"), element.error);
  }, { once: true });
  element.load();
}

function enableCorsForAudioGraph(element) {
  const source = element.currentSrc;
  if (!source || corsReloads.get(element) === source) return;
  corsReloads.set(element, source);

  const state = {
    currentTime: element.currentTime,
    paused: element.paused,
    playbackRate: element.playbackRate
  };
  let settled = false;
  let timeout;
  const cleanup = () => {
    clearTimeout(timeout);
    element.removeEventListener("loadedmetadata", onLoaded);
    element.removeEventListener("error", onError);
  };
  const onLoaded = () => {
    if (settled) return;
    settled = true;
    cleanup();
    if (encryptedMedia.has(element) || element.mediaKeys) {
      restoreNativePlayback(element, state);
      return;
    }
    restorePlayback(element, state);
    if (state.paused) {
      connectAudioGraphIfNeeded(element);
      return;
    }
    element.play().then(() => connectAudioGraphIfNeeded(element)).catch(error => {
      console.warn(browser.i18n.getMessage("audioAmplifyWarning"), error);
      restoreNativePlayback(element, state);
    });
  };
  const onError = () => {
    if (settled) return;
    settled = true;
    cleanup();
    console.warn(browser.i18n.getMessage("audioAmplifyWarning"), element.error);
    restoreNativePlayback(element, state);
  };

  element.addEventListener("loadedmetadata", onLoaded);
  element.addEventListener("error", onError);
  timeout = setTimeout(onError, 10000);
  element.crossOrigin = "anonymous";
  element.load();
}

function needsAudioGraph() {
  return volume > 1 ||
    equalizer.bass !== 0 ||
    equalizer.mid !== 0 ||
    equalizer.treble !== 0;
}

function connectAudioGraphIfNeeded(element) {
  if (!needsAudioGraph() || mediaNodes.has(element)) return;
  if (canUseAudioGraph(element)) {
    connectAudioGraph(element);
    return;
  }
  if (!element.currentSrc || encryptedMedia.has(element) || element.mediaKeys ||
      element.crossOrigin !== null) return;
  try {
    const source = new URL(element.currentSrc, document.baseURI);
    if (source.origin !== location.origin &&
        (source.protocol === "http:" || source.protocol === "https:")) {
      enableCorsForAudioGraph(element);
    }
  } catch {
    return;
  }
}

function connectAudioGraph(element) {
  const context = getAudioContext();
  if (!context) return;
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
    mediaNodes.set(element, { bassFilter, midFilter, trebleFilter, gainNode });
    element.volume = 1;
    applyVolume(element, volume);
    resumeAudioContext();
  } catch (error) {
    console.warn(browser.i18n.getMessage("audioAmplifyWarning"), error);
    applyVolume(element, volume);
  }
}

function applyEqualizerToNodes(nodes) {
  nodes.bassFilter.gain.value = equalizer.bass;
  nodes.midFilter.gain.value = equalizer.mid;
  nodes.trebleFilter.gain.value = equalizer.treble;
}

function processMedia(element) {
  if (!observedMedia.has(element)) {
    observedMedia.add(element);
    element.addEventListener("encrypted", () => encryptedMedia.add(element));
    element.addEventListener("playing", () => connectAudioGraphIfNeeded(element));
  }
  if (!element.paused) connectAudioGraphIfNeeded(element);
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

document.addEventListener("pointerdown", resumeAudioContext, true);
document.addEventListener("keydown", resumeAudioContext, true);
document.addEventListener("play", primeAudioContext, true);

browser.runtime.sendMessage({ type: "get-volume" }).then(result => {
  if (result?.equalizer) setEqualizer(result.equalizer);
  if (Number.isFinite(result?.volume)) setVolume(result.volume);
});

if (document.documentElement) scan(document);
