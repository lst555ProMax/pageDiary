const SAVE_DEBOUNCE_MS = 500;

const textarea = document.querySelector("textarea");
const statusEl = document.querySelector("footer");
const modeTabs = document.querySelectorAll(".mode-tab");

const MODE_PAGE = "page";
const MODE_SITE = "site";

let currentKey = null;
let currentMode = MODE_PAGE;
let currentOrigin = "";
let currentUrl = "";
let saveTimer = null;

function getActiveTab() {
  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      resolve(tabs && tabs[0] ? tabs[0] : null);
    });
  });
}

function normalizeUrlToKey(rawUrl, mode) {
  if (!rawUrl) return "";

  try {
    const url = new URL(rawUrl);
    return mode === MODE_SITE
      ? url.origin
      : `${url.origin}${url.pathname}`;
  } catch (error) {
    return "";
  }
}

function getOrigin(rawUrl) {
  if (!rawUrl) return "";
  try {
    return new URL(rawUrl).origin;
  } catch (error) {
    return "";
  }
}

function getModeStorageKey(origin) {
  return origin ? `mode:${origin}` : "mode:global";
}

function setModeUI(mode) {
  modeTabs.forEach((tab) => {
    const isActive = tab.dataset.mode === mode;
    tab.classList.toggle("active", isActive);
    tab.setAttribute("aria-selected", isActive ? "true" : "false");
  });
}

function updateModeTooltips(url, origin) {
  modeTabs.forEach((tab) => {
    if (tab.dataset.mode === MODE_SITE) {
      tab.title = origin || "无可用网址";
      return;
    }

    if (tab.dataset.mode === MODE_PAGE) {
      tab.title = url || "无可用网址";
    }
  });
}

async function loadNoteForActiveTab() {
  const tab = await getActiveTab();
  const url = tab && tab.url ? tab.url : "";
  const origin = getOrigin(url);

  const titleEl = document.querySelector("h1");
  const iconContainer = document.querySelector("div[aria-label='Favicon']");

  if (tab && tab.title) {
    titleEl.textContent = tab.title; // 设置网页标题
  } else {
    titleEl.textContent = "当前页面标题";
  }

  if (tab && tab.favIconUrl) {
    // 使用当前页面的 Favicon
    iconContainer.innerHTML = `<img src="${tab.favIconUrl}" class="favicon">`;
  } else if (url) {
    const hostname = new URL(url).hostname;
    iconContainer.innerHTML = `<img src="https://www.google.com/s2/favicons?domain=${hostname}&sz=32" class="favicon">`;
  } else {
    iconContainer.innerHTML = `<span class="favicon-fallback">ICON</span>`;
  }

  currentUrl = url;
  currentOrigin = origin;
  updateModeTooltips(url, origin);

  const modeKey = getModeStorageKey(origin);
  chrome.storage.local.get([modeKey], (modeResult) => {
    const storedMode = modeResult[modeKey];
    currentMode = storedMode === MODE_SITE ? MODE_SITE : MODE_PAGE;
    setModeUI(currentMode);

    const noteKey = normalizeUrlToKey(url, currentMode);
    currentKey = noteKey;

    if (!noteKey) {
      textarea.value = "";
      statusEl.textContent = "已保存";
      return;
    }

    chrome.storage.local.get([noteKey], (result) => {
      textarea.value = result[noteKey] || "";
      statusEl.textContent = "已保存";
    });
  });
}

function setSavingStatus(isSaving) {
  statusEl.textContent = isSaving ? "正在保存..." : "已保存";
}

function scheduleSave() {
  if (!currentKey) return;

  if (saveTimer) {
    clearTimeout(saveTimer);
  }

  setSavingStatus(true);
  saveTimer = setTimeout(() => {
    const content = textarea.value;
    chrome.storage.local.set({ [currentKey]: content }, () => {
      setSavingStatus(false);
    });
  }, SAVE_DEBOUNCE_MS);
}

textarea.addEventListener("input", scheduleSave);

modeTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    const nextMode = tab.dataset.mode;
    if (nextMode !== MODE_PAGE && nextMode !== MODE_SITE) return;
    if (nextMode === currentMode) return;

    if (currentKey) {
      chrome.storage.local.set({ [currentKey]: textarea.value });
    }

    const modeKey = getModeStorageKey(currentOrigin);
    chrome.storage.local.set({ [modeKey]: nextMode }, () => {
      currentMode = nextMode;
      setModeUI(currentMode);
      loadNoteForActiveTab();
    });
  });
});

chrome.tabs.onActivated.addListener(() => {
  loadNoteForActiveTab();
});

chrome.tabs.onUpdated.addListener((_tabId, changeInfo) => {
  if (changeInfo.status === "complete" || changeInfo.url) {
    loadNoteForActiveTab();
  }
});

document.addEventListener("DOMContentLoaded", () => {
  loadNoteForActiveTab();
});
