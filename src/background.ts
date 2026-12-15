/**
 * Auto Page Refresher - Background Service Worker
 * 
 * In a real Chrome extension environment, this script handles:
 * 1. Persistent alarms for refreshing tabs.
 * 2. Communication between the popup and the browser APIs.
 */

async function updateBadge() {
  const alarms = await chrome.alarms.getAll();
  const hasRefresh = alarms.some(a => a.name.startsWith('refresh-'));
  if (hasRefresh) {
    chrome.action.setBadgeText({ text: ' ' });
    chrome.action.setBadgeBackgroundColor({ color: '#FF0000' });
  } else {
    chrome.action.setBadgeText({ text: '' });
  }
}

// Initial check when background script wakes up
updateBadge();

// Listen for alarms
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name.startsWith('refresh-')) {
    const tabId = parseInt(alarm.name.split('-')[1]);
    if (!isNaN(tabId)) {
      chrome.tabs.reload(tabId);
    }
  }
});

// Handle messages from popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'START_REFRESH') {
    const { tabId, interval } = message;
    chrome.alarms.create(`refresh-${tabId}`, {
      periodInMinutes: interval / 60
    });
    updateBadge();
  } else if (message.type === 'STOP_REFRESH') {
    const { tabId } = message;
    chrome.alarms.clear(`refresh-${tabId}`, () => {
      updateBadge();
    });
  }
});

// Clear alarm if tab is closed
chrome.tabs.onRemoved.addListener((tabId) => {
  chrome.alarms.clear(`refresh-${tabId}`, () => {
    updateBadge();
  });
});

// Detect 404 errors on refreshed tabs
if (chrome.webRequest) {
  chrome.webRequest.onCompleted.addListener(
    (details) => {
      if (details.type === 'main_frame' && details.statusCode === 404) {
        chrome.alarms.get(`refresh-${details.tabId}`, (alarm) => {
          if (alarm) {
            // Tell the UI to play the 404 alert
            chrome.runtime.sendMessage({ type: 'PLAY_404_ALERT', tabId: details.tabId, url: details.url }).catch(() => {});
          }
        });
      }
    },
    { urls: ['<all_urls>'] }
  );
}
