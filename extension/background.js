// SuperHand Chrome Extension - Background Service Worker
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({ serverUrl: 'http://localhost:8000', history: [] });
});
