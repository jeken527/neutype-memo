/* scrapbook-tools.js — 스크랩북: 카드 이동·크기조절, 카드 추가, 붙여넣기, 우클릭 메뉴 */

function selectSbItem(id) {
  selectedSbItemId = id;
  document.querySelectorAll('.sb-item').forEach(node => {
    node.classList.toggle('selected', node.dataset.id === id);
  });
}

function clearSnapGuides() {
  el.sbItemsContainer.querySelectorAll('.snap-guide-v, .snap-guide-h').forEach(g => g.remove());
}

function drawSnapGuide(type, pos) {
  const g = document.createElement('div');
  g.className = type === 'v' ? 'snap-guide-v' : 'snap-guide-h';
  if (type === 'v') g.style.left = pos + 'px';
  else g.style.top = pos + 'px';
  el.sbItemsContainer.appendChild(g);
}

function startDragSbItem(startEvent, item, domEl) {
  const note = getActiveNote();
  const startX = startEvent.clientX;
  const startY = startEvent.clientY;
  const origX = item.x;
  const origY = item.y;
  const grid = parseInt(el.snapGridSelect.value, 10) || 1;
  const SNAP_THRESHOLD = 7;
  const canvasW = el.scrapbookCanvas.clientWidth;
  const canvasH = el.scrapbookCanvas.clientHeight;

  function onMove(ev) {
    clearSnapGuides();
    let rawX = origX + (ev.clientX - startX);
    let rawY = origY + (ev.clientY - startY);

    let snappedX = grid > 1 ? Math.round(rawX / grid) * grid : rawX;
    let snappedY = grid > 1 ? Math.round(rawY / grid) * grid : rawY;

    const vTargets = [0, Math.round(canvasW / 2), canvasW];
    const hTargets = [0, Math.round(canvasH / 2), canvasH];

    (note.scrapItems || []).forEach(other => {
      if (other.id === item.id) return;
      vTargets.push(other.x, Math.round(other.x + other.w / 2), other.x + other.w);
      hTargets.push(other.y, Math.round(other.y + other.h / 2), other.y + other.h);
    });

    let guideV = null;
    for (const tx of vTargets) {
      if (Math.abs(rawX - tx) <= SNAP_THRESHOLD) { snappedX = tx; guideV = tx; break; }
      if (Math.abs((rawX + item.w / 2) - tx) <= SNAP_THRESHOLD) { snappedX = Math.round(tx - item.w / 2); guideV = tx; break; }
      if (Math.abs((rawX + item.w) - tx) <= SNAP_THRESHOLD) { snappedX = tx - item.w; guideV = tx; break; }
    }

    let guideH = null;
    for (const ty of hTargets) {
      if (Math.abs(rawY - ty) <= SNAP_THRESHOLD) { snappedY = ty; guideH = ty; break; }
      if (Math.abs((rawY + item.h / 2) - ty) <= SNAP_THRESHOLD) { snappedY = Math.round(ty - item.h / 2); guideH = ty; break; }
      if (Math.abs((rawY + item.h) - ty) <= SNAP_THRESHOLD) { snappedY = ty - item.h; guideH = ty; break; }
    }

    snappedX = Math.max(0, snappedX);
    snappedY = Math.max(0, snappedY);

    if (guideV !== null) drawSnapGuide('v', guideV);
    if (guideH !== null) drawSnapGuide('h', guideH);

    item.x = snappedX;
    item.y = snappedY;
    domEl.style.left = snappedX + 'px';
    domEl.style.top = snappedY + 'px';
    renderScrapbookConnectors();
  }

  function onUp() {
    clearSnapGuides();
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onUp);
    saveState();
  }

  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
}

function startResizeSbItem(startEvent, item, domEl) {
  const startX = startEvent.clientX;
  const startY = startEvent.clientY;
  const origW = item.w;
  const origH = item.h;
  const grid = parseInt(el.snapGridSelect.value, 10) || 1;

  function onMove(ev) {
    let rawW = origW + (ev.clientX - startX);
    let rawH = origH + (ev.clientY - startY);
    if (grid > 1) {
      rawW = Math.round(rawW / grid) * grid;
      rawH = Math.round(rawH / grid) * grid;
    }
    item.w = Math.max(140, rawW);
    item.h = Math.max(80, rawH);
    domEl.style.width = item.w + 'px';
    domEl.style.height = item.h + 'px';
    renderScrapbookConnectors();
  }

  function onUp() {
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onUp);
    saveState();
    if (item.type === 'draw') {
      renderScrapbookItems();
    }
  }

  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
}

function addScrapbookText(html = '새 텍스트 카드', x = 40, y = 40, label = 'TEXT') {
  const note = getActiveNote();
  if (!note) return;
  if (!note.scrapItems) note.scrapItems = [];
  const newItem = {
    id: 'sb_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    type: 'text',
    label,
    x, y, w: 260, h: 140,
    html
  };
  note.scrapItems.push(newItem);
  selectedSbItemId = newItem.id;
  saveState();
  renderAll();
}

function addScrapbookDraw(x = 50, y = 50) {
  const note = getActiveNote();
  if (!note) return;
  if (!note.scrapItems) note.scrapItems = [];
  const newItem = {
    id: 'sb_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    type: 'draw',
    x, y, w: 320, h: 240,
    dataUrl: ''
  };
  note.scrapItems.push(newItem);
  selectedSbItemId = newItem.id;
  saveState();
  renderAll();
}

function addScrapbookTable(x = 60, y = 60) {
  const note = getActiveNote();
  if (!note) return;
  if (!note.scrapItems) note.scrapItems = [];
  const newItem = {
    id: 'sb_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    type: 'table',
    x, y, w: 340, h: 180,
    cells: [
      ['항목 1', '항목 2', '항목 3'],
      ['', '', ''],
      ['', '', '']
    ]
  };
  note.scrapItems.push(newItem);
  selectedSbItemId = newItem.id;
  saveState();
  renderAll();
}

function addScrapbookAudio(src = '', title = '녹음 대기 중', x = 60, y = 60) {
  const note = getActiveNote();
  if (!note) return;
  if (!note.scrapItems) note.scrapItems = [];
  const newItem = {
    id: 'sb_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    type: 'audio',
    x, y, w: 300, h: 124,
    src,
    title
  };
  note.scrapItems.push(newItem);
  selectedSbItemId = newItem.id;
  saveState();
  renderAll();
}

function addScrapbookImage(src, x = 60, y = 60) {
  const note = getActiveNote();
  if (!note) return;
  if (!note.scrapItems) note.scrapItems = [];
  const imgObj = new Image();
  imgObj.onload = () => {
    const ratio = imgObj.width / imgObj.height || 1;
    const w = Math.min(340, Math.max(130, imgObj.width));
    const h = Math.round(w / ratio) + 22;
    const newItem = {
      id: 'sb_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      type: 'image',
      x, y, w, h,
      src
    };
    note.scrapItems.push(newItem);
    selectedSbItemId = newItem.id;
    saveState();
    renderAll();
  };
  imgObj.src = src;
}

function normalizeEmbedUrl(rawInput) {
  const trimmed = rawInput.trim();
  const iframeMatch = trimmed.match(/src=["']([^"']+)["']/i);
  let url = iframeMatch ? iframeMatch[1] : trimmed;

  const ytWatchMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{6,})/);
  if (ytWatchMatch) {
    return `https://www.youtube-nocookie.com/embed/${ytWatchMatch[1]}?rel=0&modestbranding=1`;
  }

  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) {
    return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  }

  if (!/^https?:\/\//i.test(url)) {
    url = 'https://' + url;
  }
  return url;
}

function addScrapbookEmbed(rawUrl, x = 70, y = 70) {
  const note = getActiveNote();
  if (!note) return;
  if (!note.scrapItems) note.scrapItems = [];
  const embedUrl = normalizeEmbedUrl(rawUrl);
  const newItem = {
    id: 'sb_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    type: 'embed',
    x, y, w: 420, h: 260,
    embedUrl
  };
  note.scrapItems.push(newItem);
  selectedSbItemId = newItem.id;
  saveState();
  renderAll();
}

async function pasteImageFromClipboard(x = 60, y = 60) {
  const note = getActiveNote();
  if (!note || !note.isScrapbook) return;

  if (navigator.clipboard && navigator.clipboard.read) {
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imgType = item.types.find(t => t.startsWith('image/'));
        if (imgType) {
          const blob = await item.getType(imgType);
          const reader = new FileReader();
          reader.onload = ev => addScrapbookImage(ev.target.result, x, y);
          reader.readAsDataURL(blob);
          return;
        }
      }
      showToast('클립보드에 이미지가 없습니다.');
    } catch (err) {
      showToast('클립보드 권한을 확인하거나 Ctrl+V를 사용해 주세요.');
    }
  } else {
    showToast('이 환경에서는 Ctrl+V로 이미지를 붙여넣어 주세요.');
  }
}

window.addEventListener('paste', (e) => {
  const note = getActiveNote();
  if (!note || !note.isScrapbook) return;
  const items = e.clipboardData?.items;
  if (!items) return;
  for (const item of items) {
    if (item.type.startsWith('image/')) {
      e.preventDefault();
      const file = item.getAsFile();
      if (file) {
        const reader = new FileReader();
        reader.onload = ev => addScrapbookImage(ev.target.result);
        reader.readAsDataURL(file);
      }
      break;
    }
  }
});

let ctxPos = { x: 60, y: 60 };
el.scrapbookCanvas.addEventListener('contextmenu', (e) => {
  if (e.target.closest('#sbFloatingBar')) return;
  e.preventDefault();
  const rect = el.scrapbookCanvas.getBoundingClientRect();
  ctxPos = {
    x: Math.max(0, Math.round(e.clientX - rect.left + el.scrapbookCanvas.scrollLeft)),
    y: Math.max(0, Math.round(e.clientY - rect.top + el.scrapbookCanvas.scrollTop))
  };
  el.sbContextMenu.style.left = e.clientX + 'px';
  el.sbContextMenu.style.top = e.clientY + 'px';
  el.sbContextMenu.classList.add('show');
});

el.scrapbookCanvas.addEventListener('mousedown', (e) => {
  if (e.target === el.scrapbookCanvas || e.target === el.sbItemsContainer) {
    selectedSbItemId = null;
    selectedConnectorId = null;
    document.querySelectorAll('.sb-item').forEach(n => n.classList.remove('selected'));
    renderScrapbookConnectors();
  }
});

document.getElementById('ctxPasteImage').addEventListener('click', () => {
  el.sbContextMenu.classList.remove('show');
  pasteImageFromClipboard(ctxPos.x, ctxPos.y);
});

document.getElementById('ctxAddText').addEventListener('click', () => {
  el.sbContextMenu.classList.remove('show');
  addScrapbookText('새 텍스트 카드', ctxPos.x, ctxPos.y);
});

document.getElementById('ctxAddDraw').addEventListener('click', () => {
  el.sbContextMenu.classList.remove('show');
  addScrapbookDraw(ctxPos.x, ctxPos.y);
});

document.getElementById('ctxAddTable').addEventListener('click', () => {
  el.sbContextMenu.classList.remove('show');
  addScrapbookTable(ctxPos.x, ctxPos.y);
});

document.getElementById('ctxAddAudio').addEventListener('click', () => {
  el.sbContextMenu.classList.remove('show');
  addScrapbookAudio('', '녹음 대기 중', ctxPos.x, ctxPos.y);
});

document.getElementById('ctxAddEmbed').addEventListener('click', () => {
  el.sbContextMenu.classList.remove('show');
  document.getElementById('embedModal').classList.add('show');
  document.getElementById('embedUrlInput').focus();
});
