// SuperHand Chrome Extension - Content Script
// Injected into 1688 detail pages, provides in-page collection button

(function () {
  // Don't inject twice
  if (document.getElementById('superhand-float-btn')) return;

  // Create floating collect button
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

      // Get server URL from storage
      const serverUrl = await new Promise(resolve => {
        chrome.storage.local.get(['serverUrl'], d => resolve(d.serverUrl || 'http://localhost:8000'));
      });

      const resp = await fetch(`${serverUrl}/api/collect/html/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ offer_id: offerId, html, url: window.location.href }),
      });
      const data = await resp.json();

      if (data.code === 0) {
        btn.innerHTML = '✅ 采集成功';
        btn.style.background = '#52c41a';
        setTimeout(() => {
          btn.innerHTML = '🖐️ 采集';
          btn.style.background = '#1677ff';
        }, 2000);
      } else {
        throw new Error(data.message);
      }
    } catch (e) {
      btn.innerHTML = '❌ 失败';
      btn.style.background = '#ff4d4f';
      setTimeout(() => {
        btn.innerHTML = '🖐️ 采集';
        btn.style.background = '#1677ff';
      }, 2000);
    }
  };

  document.body.appendChild(btn);
})();
