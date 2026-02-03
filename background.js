chrome.action.onClicked.addListener((tab) => {
  const tabId = tab && typeof tab.id === "number" ? tab.id : undefined;

  if (tabId !== undefined) {
    chrome.sidePanel.open({ tabId });
    return;
  }

  chrome.sidePanel.open({ windowId: chrome.windows.WINDOW_ID_CURRENT });
});
