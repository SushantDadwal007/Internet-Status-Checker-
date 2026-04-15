/* ─────────────────────────────────────────────────────────
   NetPulse — Internet Status Checker
   Checks: navigator.onLine, live fetch ping, auto-refresh
───────────────────────────────────────────────────────── */

// ── State ────────────────────────────────────────────────
let totalChecks   = 0;
let historyEvents = [];
let isChecking    = false;
let autoInterval  = null;

// ── DOM refs ─────────────────────────────────────────────
const statusCard    = document.getElementById('statusCard');
const statusLabel   = document.getElementById('statusLabel');
const statusSublabel= document.getElementById('statusSublabel');
const signalRings   = document.getElementById('signalRings');
const bgGlow        = document.getElementById('bgGlow');
const liveDot       = document.querySelector('.live-dot');
const checkBtn      = document.getElementById('checkBtn');
const pingVal       = document.getElementById('pingVal');
const qualityVal    = document.getElementById('qualityVal');
const checksVal     = document.getElementById('checksVal');
const historyList   = document.getElementById('historyList');
const historyCount  = document.getElementById('historyCount');
const lastChecked   = document.getElementById('lastChecked');
const iconOnline    = document.getElementById('iconOnline');
const iconOffline   = document.getElementById('iconOffline');
const iconChecking  = document.getElementById('iconChecking');

// ── Ping Test ─────────────────────────────────────────────
// Fetches a tiny resource to measure round-trip time.
// Uses multiple fallback URLs for reliability.
const PING_URLS = [
  'https://www.google.com/favicon.ico',
  'https://www.cloudflare.com/favicon.ico',
  'https://httpbin.org/get',
];

async function measurePing() {
  for (const url of PING_URLS) {
    try {
      const start = performance.now();
      await fetch(url + '?_nc=' + Date.now(), {
        method: 'HEAD',
        cache: 'no-store',
        mode: 'no-cors',
        signal: AbortSignal.timeout(5000),
      });
      const ping = Math.round(performance.now() - start);
      return ping;
    } catch {
      // try next URL
    }
  }
  return null; // all failed → offline
}

// ── Quality rating ────────────────────────────────────────
function getPingQuality(ping) {
  if (ping === null) return { label: 'No signal', grade: 'offline' };
  if (ping < 60)    return { label: 'Excellent',  grade: 'excellent' };
  if (ping < 150)   return { label: 'Good',       grade: 'good' };
  if (ping < 300)   return { label: 'Fair',       grade: 'fair' };
  return             { label: 'Poor',            grade: 'poor' };
}

// ── Set UI to "checking" state ────────────────────────────
function setChecking() {
  statusCard.className    = 'status-card';
  signalRings.className   = 'signal-rings checking';
  bgGlow.className        = 'bg-glow';
  liveDot.className       = 'live-dot';
  statusLabel.textContent    = 'Checking…';
  statusSublabel.textContent = 'Measuring your connection';
  iconOnline.classList.add('hidden');
  iconOffline.classList.add('hidden');
  iconChecking.classList.remove('hidden');
}

// ── Apply final online/offline state ─────────────────────
function applyStatus(isOnline, ping) {
  const quality = getPingQuality(ping);

  if (isOnline) {
    statusCard.className    = 'status-card online';
    signalRings.className   = 'signal-rings online';
    bgGlow.className        = 'bg-glow online';
    liveDot.className       = 'live-dot online';
    statusLabel.textContent    = 'You\'re Online';
    statusSublabel.textContent = 'Connected to the internet';
    iconOnline.classList.remove('hidden');
    iconOffline.classList.add('hidden');
    iconChecking.classList.add('hidden');

    pingVal.textContent    = ping !== null ? ping + 'ms' : '—';
    qualityVal.textContent = quality.label;
  } else {
    statusCard.className    = 'status-card offline';
    signalRings.className   = 'signal-rings offline';
    bgGlow.className        = 'bg-glow offline';
    liveDot.className       = 'live-dot offline';
    statusLabel.textContent    = 'You\'re Offline';
    statusSublabel.textContent = 'No internet connection detected';
    iconOnline.classList.add('hidden');
    iconOffline.classList.remove('hidden');
    iconChecking.classList.add('hidden');

    pingVal.textContent    = '—';
    qualityVal.textContent = '—';
  }
}

// ── Add a history entry ───────────────────────────────────
function addHistory(isOnline, ping, timestamp) {
  const time = timestamp.toLocaleTimeString([], {
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  });

  historyEvents.unshift({ isOnline, ping, time });
  if (historyEvents.length > 20) historyEvents.pop();

  // Remove empty message
  const empty = historyList.querySelector('.history-empty');
  if (empty) empty.remove();

  // Build item
  const item = document.createElement('div');
  item.className = 'history-item ' + (isOnline ? 'online' : 'offline');
  item.innerHTML = `
    <div class="history-dot ${isOnline ? 'online' : 'offline'}"></div>
    <div class="history-info">
      <div class="history-status">${isOnline ? 'Online' : 'Offline'}</div>
      <div class="history-time">${time}</div>
    </div>
    <div class="history-ping">${ping !== null ? ping + 'ms' : '—'}</div>
  `;

  // Prepend
  historyList.insertBefore(item, historyList.firstChild);

  // Keep max 20 items in DOM
  while (historyList.children.length > 20) {
    historyList.removeChild(historyList.lastChild);
  }

  historyCount.textContent = historyEvents.length + ' event' +
    (historyEvents.length !== 1 ? 's' : '');
}

// ── Main check function ───────────────────────────────────
async function checkStatus() {
  if (isChecking) return;
  isChecking = true;

  setChecking();

  let ping     = null;
  let isOnline = navigator.onLine;

  // Even if navigator.onLine is true, verify with a real fetch
  if (isOnline) {
    ping = await measurePing();
    // If fetch failed despite navigator.onLine, mark offline
    if (ping === null) isOnline = false;
  }

  totalChecks++;
  checksVal.textContent = totalChecks;

  const now = new Date();
  applyStatus(isOnline, ping);
  addHistory(isOnline, ping, now);

  lastChecked.textContent = 'Last checked: ' + now.toLocaleTimeString([], {
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  });

  isChecking = false;
}

// ── Manual check (button) ─────────────────────────────────
function manualCheck() {
  // Spin animation
  checkBtn.classList.add('spinning');
  checkBtn.disabled = true;
  setTimeout(() => {
    checkBtn.classList.remove('spinning');
    checkBtn.disabled = false;
  }, 700);

  checkStatus();
}

// ── Auto-refresh ──────────────────────────────────────────
function startAutoRefresh(intervalMs = 5000) {
  if (autoInterval) clearInterval(autoInterval);
  autoInterval = setInterval(checkStatus, intervalMs);
}

// ── Browser online/offline events (instant feedback) ─────
window.addEventListener('online', () => {
  // Trigger a fresh check when browser detects reconnect
  checkStatus();
});

window.addEventListener('offline', () => {
  applyStatus(false, null);
  addHistory(false, null, new Date());
  lastChecked.textContent = 'Last checked: ' + new Date().toLocaleTimeString([], {
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  });
  totalChecks++;
  checksVal.textContent = totalChecks;
});

// ── Visibility API — re-check when tab becomes active ─────
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    checkStatus();
    startAutoRefresh();
  } else {
    clearInterval(autoInterval);
  }
});

// ── Init ──────────────────────────────────────────────────
checkStatus();
startAutoRefresh(5000);
