// SuperHand Chrome Extension - Content Script
// Injected into 1688 detail pages, sends data via background.js to avoid CORS

(function () {
  // Don't inject twice
  if (document.getElementById('superhand-float-btn')) return;

  const btn = document.createElement('div');
  btn.id = 'superhand-float-btn';
  btn.innerHTML = '🖐️ 采集';
  btn.style.cssText = `
    position: fixed; right: 20px; bottom: 80px; z-index: 99999;
    background: #1677ff; color: #fff; padding: 10px 18px; border-radius: 20px;
    font-size: 14px; font-weight: 600; cursor: pointer; box-shadow: 0 2px 8px rgba(0,0,0,0.2);
    transition: all 0.2s; user-select: none;
  `;
  btn.onmouseenter = () => { btn.style.transform = 'scale(1.05)'; btn.style.background = '#0958d9'; };
  btn.onmouseleave = () => { btn.style.transform = 'scale(1)'; btn.style.background = '#1677ff'; };

  btn.onclick = async () => {
    btn.innerHTML = '⏳ 采集中...';
    btn.style.background = '#999';

    try {
      const match = window.location.href.match(/offer\/(\d+)/);
      const offerId = match ? match[1] : '';
      const html = document.documentElement.outerHTML;

      // Extract detailUrl from embedded JSON data
      let detailUrl = '';
      try {
        const scripts = document.querySelectorAll('script');
        for (const script of scripts) {
          const text = script.textContent || '';
          const m = text.match(/"detailUrl"\s*:\s*"([^"]+)"/);
          if (m) { detailUrl = m[1]; break; }
        }
      } catch(e) {}

      // Send via background script (avoids CORS)
      const response = await chrome.runtime.sendMessage({
        type: 'collect',
        offer_id: offerId,
        html,
        url: window.location.href,
        detail_url: detailUrl,
      });

      if (response?.success) {
        const collectId = response.data?.collect_id || '';
        btn.innerHTML = collectId ? `✅ ${collectId}` : '✅ 成功';
        btn.style.background = '#52c41a';

        // Copy collect_id to clipboard
        if (collectId && navigator.clipboard) {
          navigator.clipboard.writeText(collectId).catch(() => {});
        }

        setTimeout(() => {
          btn.innerHTML = '🖐️ 采集';
          btn.style.background = '#1677ff';
        }, 3000);
      } else {
        throw new Error(response?.error || response?.data?.message || '采集失败');
      }
    } catch (e) {
      btn.innerHTML = `❌ ${e.message || '失败'}`;
      btn.style.background = '#ff4d4f';
      setTimeout(() => {
        btn.innerHTML = '🖐️ 采集';
        btn.style.background = '#1677ff';
      }, 3000);
    }
  };

  document.body.appendChild(btn);
})();
