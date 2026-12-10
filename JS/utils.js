/* utils.js — 공용 도구: 북마크 아이콘, 날짜/시간, 토스트, 네트워크 상태 */

/* 둥근 리본 북마크 SVG */
function getBookmarkRibbonSvg(isBookmarked) {
  if (isBookmarked) {
    return `
      <svg width="14" height="16" viewBox="0 0 24 28" fill="currentColor" aria-hidden="true">
        <path d="M5 1.5h14A3.5 3.5 0 0 1 22.5 5v19.2c0 1.45-1.65 2.28-2.82 1.43L12 20.1l-7.68 5.53C3.15 26.48 1.5 25.65 1.5 24.2V5A3.5 3.5 0 0 1 5 1.5z"/>
      </svg>
    `;
  }
  return `
    <svg width="14" height="16" viewBox="0 0 24 28" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" aria-hidden="true">
      <path d="M5 2h14a3 3 0 0 1 3 3v19.1c0 1.15-1.31 1.81-2.24 1.14L12 19.7l-7.76 5.54C3.31 25.91 2 25.25 2 24.1V5a3 3 0 0 1 3-3z"/>
    </svg>
  `;
}

function formatDateObject(d) {
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function getNowString() {
  return formatDateObject(new Date());
}

function formatDuration(sec) {
  if (!isFinite(sec) || sec < 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function showToast(msg) {
  el.toastMsg.textContent = msg;
  el.toastMsg.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.toastMsg.classList.remove('show'), 2100);
}

function updateNetworkStatus() {
  const online = navigator.onLine;
  el.netStatusIcon.classList.toggle('is-online', online);
  el.netStatusIcon.classList.toggle('is-offline', !online);
  el.netStatusIcon.title = online ? '온라인 (Wi-Fi 연결됨)' : '오프라인';
}

window.addEventListener('online', updateNetworkStatus);
window.addEventListener('offline', updateNetworkStatus);
