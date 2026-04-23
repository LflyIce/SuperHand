// SuperHand Chrome Extension - Popup Script
const SERVER_URL = 'https://item.jiuyueice.cloud';
const statusBar = document.getElementById('statusBar');
const btnCollect = document.getElementById('btnCollect');
const btnBatch = document.getElementById('btnBatch');
const btnHistory = document.getElementById('btnHistory');
const historyPanel = document.getElementById('historyPanel');
const historyCount = document.getElementById('historyCount');
const serverInput = document.getElementById('serverUrl');

// Hide server config — hardcoded
if (serverInput?.parentElement) serverInput.parentElement.style.display = 'none';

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

// Collect single product — extract HTML in page context, send via background
btnCollect.addEventListener('click', async () => {
  btnCollect.disabled = true;
  btnCollect.innerHTML = '<span class="loading"></span> 采集中...';

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    // Execute in page context to get HTML
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        let detailUrl = '';
        try {
          const scripts = document.querySelectorAll('script');
          for (const s of scripts) {
            const text = s.textContent || '';
            const m = text.match(/"detailUrl"\s*:\s*"([^"]+)"/);
            if (m) { detailUrl = m[1]; break; }
          }
        } catch(e) {}
        return {
          offer_id: (window.location.href.match(/offer\/(\d+)/) || [])[1] || '',
          html: document.documentElement.outerHTML,
          url: window.location.href,
          detail_url: detailUrl,
        };
      },
    });

    const pageData = results?.[0]?.result;
    if (!pageData) throw new Error('无法获取页面数据');

    // Send via background (avoids CORS)
    const response = await chrome.runtime.sendMessage({
      type: 'collectPopup',
      ...pageData,
    });

    if (response?.success) {
      statusBar.textContent = `✅ 采集成功：${response.title || '商品'} (ID: ${response.collect_id || ''})`;
      statusBar.className = 'status-bar success';
      addHistory(response.title || '未知商品', true, response.collect_id);
    } else {
      statusBar.textContent = `❌ 采集失败：${response?.error || '未知错误'}`;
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

    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const links = Array.from(document.querySelectorAll('a[href*="offer/"]'));
        const ids = [...new Set(links.map(a => {
          const m = a.href.match(/offer\/(\d+)/);
          return m ? m[1] : null;
        }).filter(Boolean))];
        return ids;
      },
    });

    const offerIds = results?.[0]?.result || [];
    if (!offerIds.length) {
      statusBar.textContent = '❌ 未找到商品链接';
      statusBar.className = 'status-bar error';
      return;
    }

    const response = await chrome.runtime.sendMessage({
      type: 'batchCollect',
      items: offerIds.map(id => ({ offer_id: id })),
    });

    if (response?.success) {
      statusBar.textContent = `✅ 批量采集完成：${response.count} 个商品`;
      statusBar.className = 'status-bar success';
    } else {
      statusBar.textContent = `❌ 批量采集失败：${response?.error}`;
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

function addHistory(title, success, collectId) {
  chrome.storage?.local?.get(['history'], (data) => {
    const history = data.history || [];
    history.unshift({ title, success, collectId, time: new Date().toLocaleString() });
    chrome.storage?.local?.set({ history: history.slice(0, 50) });
    updateHistory(history);
  });
}

function updateHistory(history) {
  historyCount.textContent = `${history.length} 条记录`;
  const list = document.getElementById('historyList');
  if (!list) return;
  list.innerHTML = history.slice(0, 10).map(h => `
    <div class="history-item ${h.success ? '' : 'error'}">
      <span class="history-title">${h.title}</span>
      ${h.collectId ? `<span class="history-id">${h.collectId}</span>` : ''}
      <span class="history-time">${h.time}</span>
    </div>
  `).join('');
}

chrome.storage?.local?.get(['history'], (data) => {
  updateHistory(data.history || []);
});
