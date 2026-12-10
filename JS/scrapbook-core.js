/* scrapbook-core.js — 스크랩북: 연결선, 카드 목록 그리기 */

/* ==================== 스크랩북 로직 ==================== */
let selectedSbItemId = null;

function setConnectMode(active) {
  connectMode = active;
  connectSourceId = null;
  el.btnSbConnectMode.classList.toggle('active', active);
  el.scrapbookCanvas.classList.toggle('connect-mode', active);
  document.querySelectorAll('.sb-item').forEach(node => node.classList.remove('connect-source'));
  if (active) {
    showToast('연결선 모드: 첫 번째 카드를 클릭하세요.');
  }
}

el.btnSbConnectMode.addEventListener('click', () => {
  setConnectMode(!connectMode);
});

function renderScrapbookConnectors() {
  const note = getActiveNote();
  let svg = el.sbItemsContainer.querySelector('.sb-connector-svg');
  if (!svg) {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'sb-connector-svg');
    el.sbItemsContainer.prepend(svg);
  }
  svg.innerHTML = '';
  if (!note || !Array.isArray(note.scrapConnectors) || !Array.isArray(note.scrapItems)) return;

  const itemMap = new Map(note.scrapItems.map(i => [i.id, i]));

  note.scrapConnectors.forEach(conn => {
    const fromItem = itemMap.get(conn.fromId);
    const toItem = itemMap.get(conn.toId);
    if (!fromItem || !toItem) return;

    const x1 = Math.round(fromItem.x + fromItem.w / 2);
    const y1 = Math.round(fromItem.y + fromItem.h / 2);
    const x2 = Math.round(toItem.x + toItem.w / 2);
    const y2 = Math.round(toItem.y + toItem.h / 2);

    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', x1);
    line.setAttribute('y1', y1);
    line.setAttribute('x2', x2);
    line.setAttribute('y2', y2);
    line.setAttribute('class', 'sb-connector-line' + (conn.id === selectedConnectorId ? ' selected' : ''));
    line.dataset.connId = conn.id;

    line.addEventListener('click', (e) => {
      e.stopPropagation();
      selectedConnectorId = conn.id;
      selectedSbItemId = null;
      renderScrapbookItems();
      showToast('연결선 선택됨 (Delete 키 또는 더블클릭 시 삭제)');
    });

    line.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      note.scrapConnectors = note.scrapConnectors.filter(c => c.id !== conn.id);
      if (selectedConnectorId === conn.id) selectedConnectorId = null;
      saveState();
      renderScrapbookConnectors();
      showToast('연결선이 삭제되었습니다.');
    });

    const dot1 = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot1.setAttribute('cx', x1);
    dot1.setAttribute('cy', y1);
    dot1.setAttribute('r', '4');
    dot1.setAttribute('class', 'sb-connector-dot');

    const dot2 = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot2.setAttribute('cx', x2);
    dot2.setAttribute('cy', y2);
    dot2.setAttribute('r', '4');
    dot2.setAttribute('class', 'sb-connector-dot');

    svg.appendChild(line);
    svg.appendChild(dot1);
    svg.appendChild(dot2);
  });
}

function handleCardConnectClick(itemId) {
  const note = getActiveNote();
  if (!note) return;
  if (!Array.isArray(note.scrapConnectors)) note.scrapConnectors = [];

  if (!connectSourceId) {
    connectSourceId = itemId;
    document.querySelectorAll('.sb-item').forEach(node => {
      node.classList.toggle('connect-source', node.dataset.id === itemId);
    });
    showToast('연결할 두 번째 카드를 클릭하세요.');
    return;
  }

  if (connectSourceId === itemId) {
    connectSourceId = null;
    document.querySelectorAll('.sb-item').forEach(node => node.classList.remove('connect-source'));
    showToast('연결 선택이 취소되었습니다.');
    return;
  }

  const exists = note.scrapConnectors.some(
    c => (c.fromId === connectSourceId && c.toId === itemId) || (c.fromId === itemId && c.toId === connectSourceId)
  );
  if (!exists) {
    note.scrapConnectors.push({
      id: 'conn_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      fromId: connectSourceId,
      toId: itemId
    });
    saveState();
    showToast('카드가 연결선으로 이어졌습니다.');
  } else {
    showToast('이미 연결된 카드입니다.');
  }

  setConnectMode(false);
  renderScrapbookConnectors();
}

function renderScrapbookItems() {
  const note = getActiveNote();
  el.sbItemsContainer.innerHTML = '';
  if (!note || !note.scrapItems) return;

  renderScrapbookConnectors();

  note.scrapItems.forEach(item => {
    const div = document.createElement('div');
    div.className =
      'sb-item' +
      (item.id === selectedSbItemId ? ' selected' : '') +
      (item.id === connectSourceId ? ' connect-source' : '');
    div.dataset.id = item.id;
    div.style.left = item.x + 'px';
    div.style.top = item.y + 'px';
    div.style.width = item.w + 'px';
    div.style.height = item.h + 'px';

    const labelMap = {
      text: 'TEXT',
      image: 'IMAGE',
      embed: 'EMBED',
      draw: 'DRAW',
      table: 'TABLE',
      audio: 'AUDIO'
    };
    const labelText = item.label || labelMap[item.type] || 'CARD';
    const handle = document.createElement('div');
    handle.className = 'sb-item-handle';
    handle.innerHTML = `<span>${escapeHtml(labelText)}</span><span class="sb-item-del" title="삭제">✕</span>`;

    handle.querySelector('.sb-item-del').addEventListener('click', (e) => {
      e.stopPropagation();
      note.scrapItems = note.scrapItems.filter(i => i.id !== item.id);
      if (Array.isArray(note.scrapConnectors)) {
        note.scrapConnectors = note.scrapConnectors.filter(c => c.fromId !== item.id && c.toId !== item.id);
      }
      saveState();
      renderAll();
    });

    div.appendChild(handle);

    if (item.type === 'text') {
      const content = document.createElement('div');
      content.className = 'sb-text-content';
      content.contentEditable = 'true';
      content.innerHTML = item.html || '내용을 입력하세요';
      content.addEventListener('input', () => {
        item.html = content.innerHTML;
        saveState();
        updateStatsFromSelectionOrDoc();
      });
      content.addEventListener('focus', () => selectSbItem(item.id));
      div.appendChild(content);

    } else if (item.type === 'image') {
      const img = document.createElement('img');
      img.className = 'sb-img-content';
      img.src = item.src;
      div.appendChild(img);

    } else if (item.type === 'embed') {
      const iframe = document.createElement('iframe');
      iframe.className = 'sb-embed-frame';
      iframe.src = item.embedUrl;
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      div.appendChild(iframe);

    } else if (item.type === 'draw') {
      buildDrawCardContent(div, item);

    } else if (item.type === 'table') {
      buildTableCardContent(div, item);

    } else if (item.type === 'audio') {
      buildAudioCardContent(div, item);
    }

    const resizer = document.createElement('div');
    resizer.className = 'sb-resize-handle';
    div.appendChild(resizer);

    div.addEventListener('mousedown', (e) => {
      if (e.target.classList.contains('sb-item-del')) return;
      if (connectMode) {
        e.preventDefault();
        e.stopPropagation();
        handleCardConnectClick(item.id);
        return;
      }
      selectedConnectorId = null;
      selectSbItem(item.id);
    });

    handle.addEventListener('mousedown', (e) => {
      if (e.target.classList.contains('sb-item-del')) return;
      if (connectMode) return;
      e.preventDefault();
      selectSbItem(item.id);
      startDragSbItem(e, item, div);
    });

    resizer.addEventListener('mousedown', (e) => {
      if (connectMode) return;
      e.preventDefault();
      e.stopPropagation();
      selectSbItem(item.id);
      startResizeSbItem(e, item, div);
    });

    el.sbItemsContainer.appendChild(div);
  });
}
