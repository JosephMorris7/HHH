// background.js

chrome.runtime.onInstalled.addListener(() => {
  console.log('Dark UX Detector installed');
});

// placeholder for future message handling
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // handle messages if needed
});
