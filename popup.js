// Copyright (C) 2026 Hannibal Specktor
// SPDX-License-Identifier: GPL-3.0-only

const slider = document.querySelector("#volume");
const output = document.querySelector("#value");
const presetButtons = [...document.querySelectorAll("[data-volume]")];
const equalizerToggle = document.querySelector("#equalizer-toggle");
const equalizerPanel = document.querySelector("#equalizer-panel");
const equalizerInputs = [...document.querySelectorAll("[data-band]")];
const equalizerResetButtons = [...document.querySelectorAll("[data-reset-band]")];
const equalizerResetAll = document.querySelector("#equalizer-reset-all");
const themeButtons = [...document.querySelectorAll("[data-theme]")];
const status = document.querySelector("#status");
let activeTabId;
let volumeTimer;
let equalizerTimer;

function setTheme(theme) {
  const selectedTheme = theme === "dark" ? "dark" : "light";
  document.body.dataset.theme = selectedTheme;
  themeButtons.forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.theme === selectedTheme));
  });
}

async function initializeTheme() {
  const settings = await browser.storage.local.get("popupTheme");
  setTheme(settings.popupTheme ?? "dark");
}

function updateOutput() {
  output.value = `${slider.value} %`;
}

function updateEqualizerOutputs() {
  for (const input of equalizerInputs) {
    const value = Number(input.value);
    input.nextElementSibling.value = `${value > 0 ? "+" : ""}${value} dB`;
  }
}

function setControlsDisabled(disabled) {
  slider.disabled = disabled;
  equalizerToggle.disabled = disabled;
  presetButtons.forEach(button => {
    button.disabled = disabled;
  });
  equalizerInputs.forEach(input => {
    input.disabled = disabled;
  });
  equalizerResetButtons.forEach(button => {
    button.disabled = disabled;
  });
  equalizerResetAll.disabled = disabled;
}

async function initialize() {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (!tab || !Number.isInteger(tab.id) || !/^https?:/.test(tab.url || "")) {
    setControlsDisabled(true);
    status.textContent = "Auf dieser Seite nicht verfügbar.";
    return;
  }

  activeTabId = tab.id;
  const result = await browser.runtime.sendMessage({
    type: "read-tab-volume",
    tabId: activeTabId
  });
  if (!result?.supported) {
    setControlsDisabled(true);
    status.textContent = "Auf dieser Seite nicht verfügbar.";
    return;
  }

  setControlsDisabled(false);
  slider.value = Math.round(result.volume * 100);
  for (const input of equalizerInputs) {
    input.value = result.equalizer?.[input.dataset.band] ?? 0;
  }
  updateOutput();
  updateEqualizerOutputs();
}

async function saveVolume() {
  const result = await browser.runtime.sendMessage({
    type: "set-tab-volume",
    tabId: activeTabId,
    volume: Number(slider.value) / 100
  });
  if (!result?.supported) {
    status.textContent = "Lautstärke konnte nicht gespeichert werden.";
  }
}

async function saveEqualizer() {
  const equalizer = Object.fromEntries(
    equalizerInputs.map(input => [input.dataset.band, Number(input.value)])
  );
  const result = await browser.runtime.sendMessage({
    type: "set-tab-equalizer",
    tabId: activeTabId,
    equalizer
  });
  if (!result?.supported) {
    status.textContent = "Equalizer konnte nicht gespeichert werden.";
  }
}

function scheduleSave(save, timerName, errorMessage) {
  clearTimeout(timerName === "volume" ? volumeTimer : equalizerTimer);
  const timer = setTimeout(() => {
    save().catch(error => {
      status.textContent = errorMessage;
      console.error("Page Volume:", error);
    });
  }, 50);
  if (timerName === "volume") {
    volumeTimer = timer;
  } else {
    equalizerTimer = timer;
  }
}

slider.addEventListener("input", () => {
  updateOutput();
  scheduleSave(saveVolume, "volume", "Lautstärke konnte nicht gespeichert werden.");
});

for (const button of presetButtons) {
  button.addEventListener("click", () => {
    clearTimeout(volumeTimer);
    slider.value = button.dataset.volume;
    updateOutput();
    saveVolume().catch(error => {
      status.textContent = "Lautstärke konnte nicht gespeichert werden.";
      console.error("Page Volume:", error);
    });
  });
}

equalizerToggle.addEventListener("click", () => {
  equalizerPanel.hidden = !equalizerPanel.hidden;
  equalizerToggle.setAttribute("aria-expanded", String(!equalizerPanel.hidden));
});

for (const input of equalizerInputs) {
  input.addEventListener("input", () => {
    updateEqualizerOutputs();
    scheduleSave(
      saveEqualizer,
      "equalizer",
      "Equalizer konnte nicht gespeichert werden."
    );
  });
}

for (const button of equalizerResetButtons) {
  button.addEventListener("click", () => {
    const input = equalizerInputs.find(
      candidate => candidate.dataset.band === button.dataset.resetBand
    );
    if (!input) {
      status.textContent = "Equalizer konnte nicht zurückgesetzt werden.";
      return;
    }
    input.value = "0";
    updateEqualizerOutputs();
    scheduleSave(
      saveEqualizer,
      "equalizer",
      "Equalizer konnte nicht gespeichert werden."
    );
  });
}

equalizerResetAll.addEventListener("click", () => {
  equalizerInputs.forEach(input => {
    input.value = "0";
  });
  updateEqualizerOutputs();
  scheduleSave(
    saveEqualizer,
    "equalizer",
    "Equalizer konnte nicht gespeichert werden."
  );
});

for (const button of themeButtons) {
  button.addEventListener("click", () => {
    const theme = button.dataset.theme;
    setTheme(theme);
    browser.storage.local.set({ popupTheme: theme }).catch(error => {
      status.textContent = "Farbschema konnte nicht gespeichert werden.";
      console.error("Page Volume:", error);
    });
  });
}

initializeTheme().catch(error => {
  status.textContent = "Farbschema konnte nicht geladen werden.";
  console.error("Page Volume:", error);
});

initialize().catch(error => {
  setControlsDisabled(true);
  status.textContent = "Lautstärke konnte nicht geladen werden.";
  console.error("Page Volume:", error);
});
