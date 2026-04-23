// SuperHand Chrome Extension - Background Script (Service Worker)
// Handles fetch requests to avoid CORS issues from content scripts

const SERVER_URL = 'https://item.jiuyueice.cloud';

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'collect') {
    const { offer_id, html, url } = message;
    
    fetch(`${SERVER_URL}/api/collect/html/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ offer_id, html, url }),
    })
      .then(r => r.json())
      .then(data => sendResponse({ success: data.code === 0, data }))
      .catch(e => sendResponse({ success: false, error: e.message }));
    
    return true; // Keep channel open for async response
  }

  if (message.type === 'collectPopup') {
    const { offer_id, html, url } = message;

    fetch(`${SERVER_URL}/api/collect/html/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ offer_id, html, url }),
    })
      .then(r => r.json())
      .then(data => sendResponse({
        success: data.code === 0,
        title: data.data?.alibaba?.title || '',
        collect_id: data.data?.collect_id || '',
      }))
      .catch(e => sendResponse({ success: false, error: e.message }));

    return true;
  }

  if (message.type === 'batchCollect') {
    const { items } = message;

    fetch(`${SERVER_URL}/api/collect/batch/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
    })
      .then(r => r.json())
      .then(data => sendResponse({ success: data.code === 0, count: data.data?.collected || 0 }))
      .catch(e => sendResponse({ success: false, error: e.message }));

    return true;
  }
});
