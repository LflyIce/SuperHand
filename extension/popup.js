// SuperHand Chrome Extension - Popup Script

const statusBar = document.getElementById('statusBar');
const btnCollect = document.getElementById('btnCollect');
const btnBatch = document.getElementById('btnBatch');
const btnHistory = document.getElementById('btnHistory');
const historyPanel = document.getElementById('historyPanel');
const historyCount = document.getElementById('historyCount');
const serverInput = document.getElementById('serverUrl');

// Load saved server URL
chrome.storage?.local?.get(['serverUrl', 'history'], (data) => {
  serverInput.value = data.serverUrl || 'http://localhost:8000';
  updateHistory(data.history || []);
});

serverInput.addEventListener('change', () => {
  chrome.storage?.local?.set({ serverUrl: serverInput.value.trim() });
});

// Detect current page type
chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  const url = tabs[0]?.url || '';
  if (url.includes('detail.1688.com/offer/')) {
    statusBar.textContent = '✅ 1688 商品详情页，可以采集';
    statusBar.className = 'status-bar success';
    btnCollect.disabled = false;
  } else if (url.includes('s.1688.com/') || url.includes('1688.com/search')) {
    statusBar.textContent = '✅ 1688 搜索页，支持批量采集';
    statusBar.className = 'status-bar success';
    btnCollect.disabled = true;
    btnBatch.style.display = 'block';
  } else {
    statusBar.textContent = '⚠️ 请打开 1688 商品页面';
    statusBar.className = 'status-bar';
  }
});

// Collect single product
btnCollect.addEventListener('click', async () => {
  btnCollect.disabled = true;
  btnCollect.innerHTML = '<span class="loading"></span> 采集中...';

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const serverUrl = serverInput.value.trim();

    // Execute content script to extract data
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: extractAndSend,
      args: [serverUrl],
    });

    const result = results?.[0]?.result;
    if (result?.success) {
      statusBar.textContent = `✅ 采集成功：${result.title || '商品'}`;
      statusBar.className = 'status-bar success';
      addHistory(result.title || '未知商品', true);
    } else {
      statusBar.textContent = `❌ 采集失败：${result?.error || '未知错误'}`;
      statusBar.className = 'status-bar error';
      addHistory('采集失败', false);
    }
  } catch (e) {
    statusBar.textContent = `❌ 错误：${e.message}`;
    statusBar.className = 'status-bar error';
  } finally {
    btnCollect.disabled = false;
    btnCollect.textContent = '采集此商品';
  }
});

// Batch collect
btnBatch.addEventListener('click', async () => {
  btnBatch.disabled = true;
  btnBatch.innerHTML = '<span class="loading"></span> 批量采集中...';

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const serverUrl = serverInput.value.trim();

    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: batchExtract,
      args: [serverUrl],
    });

    const result = results?.[0]?.result;
    if (result?.success) {
      statusBar.textContent = `✅ 批量采集完成：${result.count} 个商品`;
      statusBar.className = 'status-bar success';
    } else {
      statusBar.textContent = `❌ 批量采集失败：${result?.error}`;
      statusBar.className = 'status-bar error';
    }
  } catch (e) {
    statusBar.textContent = `❌ 错误：${e.message}`;
    statusBar.className = 'status-bar error';
  } finally {
    btnBatch.disabled = false;
    btnBatch.textContent = '批量采集当前页';
  }
});

// History
btnHistory.addEventListener('click', () => {
  historyPanel.style.display = historyPanel.style.display === 'none' ? 'block' : 'none';
});

function addHistory(title, success) {
  chrome.storage?.local?.get(['history'], (data) => {
    const history = data.history || [];
    history.unshift({ title, success, time: new Date().toLocaleTimeString() });
    if (history.length > 20) history.length = 20;
    chrome.storage?.local?.set({ history });
    updateHistory(history);
  });
}

function updateHistory(history) {
  historyCount.textContent = history.length;
  historyPanel.innerHTML = history.map(h => `
    <div class="history-item">
      <span class="title">${escapeHtml(h.title)}</span>
      <span class="status ${h.success ? 'ok' : 'fail'}">${h.success ? '✓' : '✗'} ${h.time}</span>
    </div>
  `).join('');
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ======== Functions injected into page ========

function extractAndSend(serverUrl) {
  // Extract offerId from URL
  const match = window.location.href.match(/offer\/(\d+)/);
  const offerId = match ? match[1] : '';

  // Get page HTML for backend parsing
  const html = document.documentElement.outerHTML;

  return fetch(`${serverUrl}/api/collect/html/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      offer_id: offerId,
      html: html,
      url: window.location.href,
    }),
  })
    .then(r => r.json())
    .then(data => ({
      success: data.code === 0,
      title: data.data?.alibaba?.title || '',
      error: data.message,
    }))
    .catch(e => ({ success: false, error: e.message }));
}

function batchExtract(serverUrl) {
  // Find all product links on search page
  const links = Array.from(document.querySelectorAll('a[href*="detail.1688.com/offer/"]'));
  const seen = new Set();
  const offerIds = [];

  links.forEach(a => {
    const m = a.href.match(/offer\/(\d+)/);
    if (m && !seen.has(m[1])) {
      seen.add(m[1]);
      offerIds.push(m[1]);
    }
  });

  if (!offerIds.length) {
    return { success: false, error: '未找到商品链接' };
  }

  // Send offer IDs to backend for URL-based collection (channel B)
  return fetch(`${serverUrl}/api/collect/batch/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ offer_ids: offerIds }),
  })
    .then(r => r.json())
    .then(data => ({
      success: data.code === 0,
      count: data.data?.collected || 0,
      error: data.message,
    }))
    .catch(e => ({ success: false, error: e.message }));
}
