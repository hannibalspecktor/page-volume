// Copyright (C) 2026 Hannibal Specktor
// SPDX-License-Identifier: GPL-3.0-only

const slider = document.querySelector("#volume");
const output = document.querySelector("#value");
const resetButton = document.querySelector("#reset");
const status = document.querySelector("#status");
let activeTabId;
let timer;

function updateOutput() {
  output.value = `${slider.value} %`;
}

async function initialize() {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (!tab || !Number.isInteger(tab.id) || !/^https?:/.test(tab.url || "")) {
    slider.disabled = true;
    resetButton.disabled = true;
    status.textContent = "Auf dieser Seite nicht verfügbar.";
    return;
  }

  activeTabId = tab.id;
  const result = await browser.runtime.sendMessage({
    type: "read-tab-volume",
    tabId: activeTabId
  });
  if (!result?.supported) {
    slider.disabled = true;
    resetButton.disabled = true;
    status.textContent = "Auf dieser Seite nicht verfügbar.";
    return;
  }

  slider.disabled = false;
  resetButton.disabled = false;
  slider.value = Math.round(result.volume * 100);
  updateOutput();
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

function scheduleVolumeSave() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    saveVolume().catch(error => {
      status.textContent = "Lautstärke konnte nicht gespeichert werden.";
      console.error("Page Volume:", error);
    });
  }, 50);
}

slider.addEventListener("input", () => {
  updateOutput();
  scheduleVolumeSave();
});

resetButton.addEventListener("click", () => {
  clearTimeout(timer);
  slider.value = "100";
  updateOutput();
  saveVolume().catch(error => {
    status.textContent = "Lautstärke konnte nicht zurückgesetzt werden.";
    console.error("Page Volume:", error);
  });
});

initialize().catch(error => {
  slider.disabled = true;
  resetButton.disabled = true;
  status.textContent = "Lautstärke konnte nicht geladen werden.";
  console.error("Page Volume:", error);
});
