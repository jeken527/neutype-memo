/* state.js — 앱 설정값, 전역 상태(state), 화면 요소 참조(el) */

const STORAGE_KEY = 'neutype_memo_v4';
const BOOKMARK_CAT = '북마크';
const HIDDEN_FILTER_KEY = '__HIDDEN__';
const LONG_PRESS_MS = 1500;
const SAVE_LONG_PRESS_MS = 1500;

let state = {
  categories: ['미분류', '업무', '아이디어', '스크랩'],
  notes: [],
  activeNoteId: null,
  filterCategory: 'ALL',
  searchQuery: '',
  wordWrap: true,
  formOpen: false,
  sidebarHidden: false,
  sortOrder: 'desc' // 'desc': 최근순, 'asc': 오래된순
};

let renderedNoteId = null;
let selectionMode = false;
let selectedCardIds = new Set();
let externalSaveMode = false;

let connectMode = false;
let connectSourceId = null;
let selectedConnectorId = null;
let audioInsertPos = { x: 60, y: 60 };
let cameraStream = null;

let searchIndex = {
  lastQuery: '',
  lastNoteIdx: -1
};

const el = {
  topStatusMsg: document.getElementById('topStatusMsg'),
  formatToolbar: document.getElementById('formatToolbar'),
  btnMenuForm: document.getElementById('btnMenuForm'),
  btnFabToggle: document.getElementById('btnFabToggle'),
  verticalMenuPopup: document.getElementById('verticalMenuPopup'),
  menuSearchInput: document.getElementById('menuSearchInput'),
  cardSelectionBar: document.getElementById('cardSelectionBar'),
  btnSelDelete: document.getElementById('btnSelDelete'),
  btnSelHide: document.getElementById('btnSelHide'),
  btnSelPin: document.getElementById('btnSelPin'),
  btnSelSort: document.getElementById('btnSelSort'),
  sortDropdownPanel: document.getElementById('sortDropdownPanel'),
  btnSelCancel: document.getElementById('btnSelCancel'),
  noteTabList: document.getElementById('noteTabList'),
  filterCategorySelect: document.getElementById('filterCategorySelect'),
  noteCategorySelect: document.getElementById('noteCategorySelect'),
  noteTitleInput: document.getElementById('noteTitleInput'),
  btnSaveNote: document.getElementById('btnSaveNote'),
  memoEditor: document.getElementById('memoEditor'),
  scrapbookWrapper: document.getElementById('scrapbookWrapper'),
  scrapbookCanvas: document.getElementById('scrapbookCanvas'),
  sbItemsContainer: document.getElementById('sbItemsContainer'),
  sbFloatingBar: document.getElementById('sbFloatingBar'),
  btnToggleScrapbook: document.getElementById('btnToggleScrapbook'),
  btnSbConnectMode: document.getElementById('btnSbConnectMode'),
  snapGridSelect: document.getElementById('snapGridSelect'),
  statusLine: document.getElementById('statusLine'),
  statusCol: document.getElementById('statusCol'),
  statusCharsNoSpace: document.getElementById('statusCharsNoSpace'),
  statusCharsWithSpace: document.getElementById('statusCharsWithSpace'),
  toastMsg: document.getElementById('toastMsg'),
  sbContextMenu: document.getElementById('sbContextMenu')
};


/* utils.js — 공용 도구: 북마크 아이콘, 날짜/시간, 상단 상태 메시지, 네트워크 상태 */

let isOnlineStatus = typeof navigator !== 'undefined' ? Boolean(navigator.onLine) : true;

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

/* 제목에 날짜/시간이 기록되어 있으면 timestamp 반환, 줄글 제목이면 null 반환 */
function parseTitleDateTime(title) {
  if (typeof title !== 'string') return null;
  const trimmed = title.trim();
  if (!trimmed) return null;

  const fullMatch = trimmed.match(
    /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/
  );
  if (!fullMatch) return null;

  const year = Number(fullMatch[1]);
  const month = Number(fullMatch[2]) - 1;
  const day = Number(fullMatch[3]);
  const hour = fullMatch[4] !== undefined ? Number(fullMatch[4]) : 0;
  const minute = fullMatch[5] !== undefined ? Number(fullMatch[5]) : 0;
  const second = fullMatch[6] !== undefined ? Number(fullMatch[6]) : 0;

  const dateObj = new Date(year, month, day, hour, minute, second);
  if (
    dateObj.getFullYear() !== year ||
    dateObj.getMonth() !== month ||
    dateObj.getDate() !== day
  ) {
    return null;
  }
  return dateObj.getTime();
}

/* 최상단 타이틀 바 맨 오른쪽에 3~5초간 상태 메시지 출력 후 소멸 */
function showTopStatus(msg, duration = 3800) {
  if (!el.topStatusMsg) return;
  const clampedDuration = Math.min(5000, Math.max(3000, Number(duration) || 3800));
  el.topStatusMsg.textContent = msg || '';
  if (!msg) {
    el.topStatusMsg.classList.remove('show');
    return;
  }
  el.topStatusMsg.classList.add('show');
  clearTimeout(showTopStatus._t);
  clearTimeout(showTopStatus._clearText);
  showTopStatus._t = setTimeout(() => {
    el.topStatusMsg.classList.remove('show');
    showTopStatus._clearText = setTimeout(() => {
      if (!el.topStatusMsg.classList.contains('show')) {
        el.topStatusMsg.textContent = '';
      }
    }, 260);
  }, clampedDuration);
}

function showToast(msg) {
  if (!el.toastMsg) return;
  el.toastMsg.textContent = msg;
  el.toastMsg.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.toastMsg.classList.remove('show'), 2100);
}

/* NET STATUS 확인 기능 유지 (와이파이 아이콘 삭제 대응) */
function updateNetworkStatus() {
  isOnlineStatus = typeof navigator !== 'undefined' ? Boolean(navigator.onLine) : true;
  document.documentElement.dataset.netStatus = isOnlineStatus ? 'online' : 'offline';
}

function getNetworkStatus() {
  updateNetworkStatus();
  return isOnlineStatus;
}

window.addEventListener('online', () => {
  updateNetworkStatus();
  showTopStatus('ONLINE');
});

window.addEventListener('offline', () => {
  updateNetworkStatus();
  showTopStatus('OFFLINE');
});


/* storage.js — 저장/불러오기, 샘플 메모, 검색용 텍스트 */

function saveState(updateStatus = true) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    if (updateStatus) {
      showTopStatus(`저장됨 (${getNowString().split(' ')[1]})`);
    }
  } catch (err) {
    console.error('저장 실패:', err);
    showToast('저장 공간이 부족하거나 오류가 발생했습니다.');
  }
}

function deriveInitialCreatedAt(note) {
  if (note.createdAt) return note.createdAt;
  if (typeof note.id === 'string' && note.id.startsWith('note_')) {
    const ts = Number(note.id.slice(5));
    if (Number.isFinite(ts) && ts > 1000000000000) {
      return formatDateObject(new Date(ts));
    }
  }
  return note.updatedAt || getNowString();
}

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('neutype_memo_v3');
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      state = { ...state, ...parsed };
    } catch (e) {
      console.error('불러오기 실패:', e);
    }
  }
  state.searchQuery = state.searchQuery || '';
  state.sortOrder = state.sortOrder === 'asc' ? 'asc' : 'desc';

  state.categories = (Array.isArray(state.categories) ? state.categories : ['미분류', '업무', '아이디어', '스크랩'])
    .filter(c => c !== BOOKMARK_CAT);
  if (state.categories.length === 0) {
    state.categories = ['미분류', '업무', '아이디어'];
  }

  if (!Array.isArray(state.notes) || state.notes.length === 0) {
    createSampleNotes();
  } else {
    state.notes = state.notes.map(n => {
      const wasBookmarkCat = n.category === BOOKMARK_CAT;
      const createdAt = deriveInitialCreatedAt(n);
      return {
        ...n,
        createdAt,
        bookmarked: typeof n.bookmarked === 'boolean' ? n.bookmarked : wasBookmarkCat,
        category: wasBookmarkCat ? (state.categories[0] || '미분류') : (n.category || state.categories[0] || '미분류'),
        hidden: Boolean(n.hidden),
        pinned: Boolean(n.pinned),
        scrapItems: Array.isArray(n.scrapItems) ? n.scrapItems : [],
        scrapConnectors: Array.isArray(n.scrapConnectors) ? n.scrapConnectors : []
      };
    });
  }

  const visibleNotes = state.notes.filter(n => !n.hidden);
  const pool = visibleNotes.length > 0 ? visibleNotes : state.notes;
  if (!state.activeNoteId || !pool.find(n => n.id === state.activeNoteId)) {
    state.activeNoteId = pool[0].id;
  }
}

function createSampleNotes() {
  const now = getNowString();
  state.notes = [
    {
      id: 'note_' + Date.now(),
      title: now,
      category: '미분류',
      bookmarked: true,
      htmlContent: '<b>SOFT MEMO</b><br>첫 번째 줄입니다.<br>두 번째 줄 텍스트를 입력해 보세요.<br>세 번째 줄입니다.',
      isScrapbook: false,
      scrapItems: [],
      scrapConnectors: [],
      hidden: false,
      pinned: false,
      createdAt: now,
      updatedAt: now
    }
  ];
  state.activeNoteId = state.notes[0].id;
}

function getActiveNote() {
  return state.notes.find(n => n.id === state.activeNoteId);
}

/* 보관 개수 계산 기능 유지 (추후 별도 배치용) */
function getVisibleNotesCount() {
  return state.notes.filter(n => !n.hidden).length;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[m]);
}

function getNoteSearchableText(note) {
  const d = document.createElement('div');
  d.innerHTML = note.htmlContent || '';
  const memoText = d.innerText || '';
  const scrapText = (note.scrapItems || [])
    .map(i => {
      if (i.type === 'text') {
        const td = document.createElement('div');
        td.innerHTML = i.html || '';
        return td.innerText;
      }
      if (i.type === 'table' && Array.isArray(i.cells)) {
        return i.cells.flat().join(' ');
      }
      if (i.type === 'audio') {
        return i.title || '';
      }
      if (i.type === 'link') {
        return `${i.label || ''} ${i.url || ''}`;
      }
      if (i.type === 'code') {
        return i.code || '';
      }
      return '';
    }).join(' ');
  const bmLabel = note.bookmarked ? BOOKMARK_CAT : '';
  return `${note.title || ''} ${note.category || ''} ${bmLabel} ${memoText} ${scrapText}`.toLowerCase();
}


/* sidebar.js — 왼쪽 사이드바: 카테고리 필터, 메모 카드 목록, 선택 모드(삭제·숨김·고정·정렬) */

function enterSelectionMode(initialNoteId) {
  selectionMode = true;
  selectedCardIds.clear();
  if (initialNoteId) {
    selectedCardIds.add(initialNoteId);
  }
  el.cardSelectionBar.classList.add('open');
  renderTabs();
  showToast('선택 모드: 카드를 눌러 추가 선택하거나 위 아이콘으로 작업하세요.');
}

function exitSelectionMode() {
  selectionMode = false;
  selectedCardIds.clear();
  el.cardSelectionBar.classList.remove('open');
  if (el.sortDropdownPanel) el.sortDropdownPanel.classList.remove('show');
  renderTabs();
}

/* 메모 정렬: 1) 상단 고정(pinned) 우선 2) 날짜/시간이 아닌 줄글 제목 메모 최상단 3) 제목 날짜/시간 기준 최근순/오래된순 */
function sortNotesByCriteria(notesList, order = state.sortOrder) {
  const isAsc = order === 'asc';
  return [...notesList].sort((a, b) => {
    const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
    if (pinDiff !== 0) return pinDiff;

    const tsA = parseTitleDateTime(a.title);
    const tsB = parseTitleDateTime(b.title);
    const isTextTitleA = tsA === null;
    const isTextTitleB = tsB === null;

    if (isTextTitleA !== isTextTitleB) {
      return isTextTitleA ? -1 : 1;
    }

    if (isTextTitleA && isTextTitleB) {
      return String(a.title || '').localeCompare(String(b.title || ''), 'ko');
    }

    return isAsc ? tsA - tsB : tsB - tsA;
  });
}

function renderCategories() {
  const prevFilter = state.filterCategory;
  const visibleCount = getVisibleNotesCount();
  const bookmarkCount = state.notes.filter(n => !n.hidden && n.bookmarked).length;
  const hiddenCount = state.notes.filter(n => n.hidden).length;

  el.filterCategorySelect.innerHTML = `<option value="ALL">전체 카테고리 (${visibleCount})</option>`;
  const optBm = document.createElement('option');
  optBm.value = BOOKMARK_CAT;
  optBm.textContent = `${BOOKMARK_CAT} (${bookmarkCount})`;
  el.filterCategorySelect.appendChild(optBm);

  el.noteCategorySelect.innerHTML = '';

  state.categories.forEach(cat => {
    const count = state.notes.filter(n => !n.hidden && n.category === cat).length;
    const opt1 = document.createElement('option');
    opt1.value = cat;
    opt1.textContent = `${cat} (${count})`;
    el.filterCategorySelect.appendChild(opt1);

    const opt2 = document.createElement('option');
    opt2.value = cat;
    opt2.textContent = cat;
    el.noteCategorySelect.appendChild(opt2);
  });

  if (hiddenCount > 0 || prevFilter === HIDDEN_FILTER_KEY) {
    const optHidden = document.createElement('option');
    optHidden.value = HIDDEN_FILTER_KEY;
    optHidden.textContent = `숨김 메모 (${hiddenCount})`;
    el.filterCategorySelect.appendChild(optHidden);
  }

  const validValues = ['ALL', BOOKMARK_CAT, ...state.categories, HIDDEN_FILTER_KEY];
  el.filterCategorySelect.value = validValues.includes(prevFilter) ? prevFilter : 'ALL';

  const active = getActiveNote();
  if (active) {
    el.noteCategorySelect.value = state.categories.includes(active.category) ? active.category : state.categories[0];
  }
}

function renderTabs() {
  el.noteTabList.innerHTML = '';
  const q = (state.searchQuery || '').trim().toLowerCase();

  let filtered = [];
  if (q) {
    filtered = state.notes.filter(n => getNoteSearchableText(n).includes(q));
  } else if (state.filterCategory === HIDDEN_FILTER_KEY) {
    filtered = state.notes.filter(n => n.hidden);
  } else if (state.filterCategory === BOOKMARK_CAT) {
    filtered = state.notes.filter(n => !n.hidden && n.bookmarked);
  } else if (state.filterCategory === 'ALL') {
    filtered = state.notes.filter(n => !n.hidden);
  } else {
    filtered = state.notes.filter(n => !n.hidden && n.category === state.filterCategory);
  }

  filtered = sortNotesByCriteria(filtered, state.sortOrder);

  if (el.sortDropdownPanel) {
    el.sortDropdownPanel.querySelectorAll('[data-sort]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.sort === state.sortOrder);
    });
  }

  if (filtered.length === 0) {
    const emptyBox = document.createElement('div');
    emptyBox.style.padding = '18px 12px';
    emptyBox.style.fontSize = '11px';
    emptyBox.style.color = '#888888';
    emptyBox.style.textAlign = 'center';
    emptyBox.textContent = q ? `"${state.searchQuery}" 검색 결과가 없습니다.` : '표시할 메모가 없습니다.';
    el.noteTabList.appendChild(emptyBox);
    getVisibleNotesCount();
    return;
  }

  filtered.forEach(note => {
    const tab = document.createElement('div');
    const isCardSelected = selectionMode && selectedCardIds.has(note.id);
    tab.className =
      'note-tab' +
      (!selectionMode && note.id === state.activeNoteId ? ' active' : '') +
      (isCardSelected ? ' selected-card' : '') +
      (note.pinned ? ' pinned-note' : '') +
      (note.hidden ? ' hidden-note-badge' : '');

    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = note.htmlContent || '';
    const plain = note.isScrapbook
      ? `[스크랩북 개체 ${(note.scrapItems || []).length}개]`
      : (tempDiv.innerText.trim().split('\n')[0] || '내용 없음');

    const isBookmarked = Boolean(note.bookmarked);
    const pinPrefix = note.pinned ? '<span class="note-pin-badge" title="상단 고정됨">📌</span>' : '';

    tab.innerHTML = `
      <div class="note-tab-row1">
        <div class="note-tab-title">${pinPrefix}${escapeHtml(note.title)}</div>
        <button class="bookmark-btn ${isBookmarked ? 'bookmarked' : ''}" title="${isBookmarked ? '북마크 해제' : '북마크 추가'}">${getBookmarkRibbonSvg(isBookmarked)}</button>
      </div>
      <div class="note-tab-row2">
        <span class="note-tab-cat">${escapeHtml(note.category)}${note.hidden ? ' · 숨김' : ''}</span>
      </div>
      <div class="note-tab-row3">
        <div class="note-tab-preview">${escapeHtml(plain)}</div>
      </div>
    `;

    tab.querySelector('.bookmark-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      note.bookmarked = !note.bookmarked;
      showToast(note.bookmarked ? '북마크에 추가했습니다.' : '북마크가 해제되었습니다.');
      saveState();
      renderAll();
    });

    let pressTimer = null;
    let startX = 0;
    let startY = 0;
    let longPressedTriggered = false;

    const cancelLongPress = () => {
      if (pressTimer) {
        clearTimeout(pressTimer);
        pressTimer = null;
      }
    };

    tab.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.bookmark-btn')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      longPressedTriggered = false;
      startX = e.clientX;
      startY = e.clientY;
      cancelLongPress();

      if (!selectionMode) {
        pressTimer = setTimeout(() => {
          longPressedTriggered = true;
          enterSelectionMode(note.id);
        }, LONG_PRESS_MS);
      }
    });

    tab.addEventListener('pointermove', (e) => {
      if (!pressTimer) return;
      const dx = Math.abs(e.clientX - startX);
      const dy = Math.abs(e.clientY - startY);
      if (dx > 8 || dy > 8) {
        cancelLongPress();
      }
    });

    tab.addEventListener('pointerup', cancelLongPress);
    tab.addEventListener('pointercancel', cancelLongPress);
    tab.addEventListener('mouseleave', cancelLongPress);

    tab.addEventListener('click', (e) => {
      if (e.target.closest('.bookmark-btn')) return;
      if (longPressedTriggered) {
        longPressedTriggered = false;
        return;
      }

      if (selectionMode) {
        if (selectedCardIds.has(note.id)) {
          selectedCardIds.delete(note.id);
          if (selectedCardIds.size === 0) {
            exitSelectionMode();
            return;
          }
        } else {
          selectedCardIds.add(note.id);
        }
        renderTabs();
        return;
      }

      syncCurrentNoteFromUI();
      state.activeNoteId = note.id;
      saveState(false);
      renderAll();
    });

    el.noteTabList.appendChild(tab);
  });

  getVisibleNotesCount();
}

/* 선택 모드 액션 바 버튼 핸들러 */
el.btnSelCancel.addEventListener('click', exitSelectionMode);

el.btnSelDelete.addEventListener('click', () => {
  if (selectedCardIds.size === 0) {
    showToast('선택된 메모가 없습니다.');
    return;
  }

  const targets = state.notes.filter(n => selectedCardIds.has(n.id));
  if (state.notes.length - targets.length < 1) {
    showToast('최소 1개의 메모는 남겨두어야 합니다.');
    return;
  }

  state.notes = state.notes.filter(n => !selectedCardIds.has(n.id));
  if (!state.notes.find(n => n.id === state.activeNoteId)) {
    const nextVisible = state.notes.find(n => !n.hidden) || state.notes[0];
    state.activeNoteId = nextVisible.id;
  }

  const deletedCount = targets.length;
  exitSelectionMode();
  saveState();
  renderAll();
  showToast(`${deletedCount}개 메모를 삭제했습니다.`);
});

el.btnSelHide.addEventListener('click', () => {
  if (selectedCardIds.size === 0) {
    showToast('선택된 메모가 없습니다.');
    return;
  }

  const targets = state.notes.filter(n => selectedCardIds.has(n.id));
  const allAlreadyHidden = targets.every(n => n.hidden);

  targets.forEach(n => {
    n.hidden = !allAlreadyHidden;
  });

  if (!allAlreadyHidden) {
    const firstVisible = state.notes.find(n => !n.hidden);
    if (firstVisible && selectedCardIds.has(state.activeNoteId)) {
      state.activeNoteId = firstVisible.id;
    }
    showToast(`${targets.length}개 메모를 숨김 처리했습니다.`);
  } else {
    showToast(`${targets.length}개 메모를 다시 표시했습니다.`);
  }

  exitSelectionMode();
  saveState();
  renderAll();
});

/* 선택 모드: 고정 버튼 */
if (el.btnSelPin) {
  el.btnSelPin.addEventListener('click', () => {
    if (selectedCardIds.size === 0) {
      showToast('선택된 메모가 없습니다.');
      return;
    }
    const targets = state.notes.filter(n => selectedCardIds.has(n.id));
    const allPinned = targets.every(n => n.pinned);
    targets.forEach(n => {
      n.pinned = !allPinned;
    });
    state.notes = sortNotesByCriteria(state.notes, state.sortOrder);
    exitSelectionMode();
    saveState();
    renderAll();
    showToast(!allPinned ? `${targets.length}개 메모를 상단에 고정했습니다.` : `${targets.length}개 메모의 상단 고정을 해제했습니다.`);
  });
}

/* 선택 모드: 정렬 버튼 & 최근순/오래된순 드롭다운 */
if (el.btnSelSort && el.sortDropdownPanel) {
  el.btnSelSort.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = el.sortDropdownPanel.classList.contains('show');
    document.querySelectorAll('.dropdown-panel, .more-popover-card').forEach(p => p.classList.remove('show'));
    if (!isOpen) el.sortDropdownPanel.classList.add('show');
  });

  el.sortDropdownPanel.querySelectorAll('[data-sort]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const order = btn.dataset.sort === 'asc' ? 'asc' : 'desc';
      state.sortOrder = order;
      state.notes = sortNotesByCriteria(state.notes, order);
      el.sortDropdownPanel.classList.remove('show');
      saveState(false);
      renderTabs();
      showToast(order === 'desc' ? '최근순으로 정렬했습니다.' : '오래된순으로 정렬했습니다.');
    });
  });
}


/* editor.js — 메모 작성란: 렌더링, 통계, 서식 버튼(제목/말머리/들여쓰기), URL 자동 링크 */

function renderEditor() {
  const note = getActiveNote();
  if (!note) return;

  el.menuSearchInput.value = state.searchQuery || '';
  el.noteTitleInput.value = note.title;
  el.noteCategorySelect.value = state.categories.includes(note.category) ? note.category : state.categories[0];
  el.memoEditor.classList.toggle('nowrap', !state.wordWrap);
  updateWrapButton();
  updateSaveButtonLabel();
  el.formatToolbar.classList.toggle('open', !!state.formOpen);
  el.btnMenuForm.classList.toggle('active', !!state.formOpen);

  if (note.isScrapbook) {
    el.memoEditor.style.display = 'none';
    el.scrapbookWrapper.classList.add('active');
    el.btnToggleScrapbook.classList.add('active');
    el.btnToggleScrapbook.textContent = '⊞ 스크랩북';
    const hasItems = Array.isArray(note.scrapItems) && note.scrapItems.length > 0;
    el.btnToggleScrapbook.disabled = hasItems;
    el.btnToggleScrapbook.title = hasItems ? '개체가 추가된 스크랩북은 일반 메모장으로 돌아갈 수 없습니다.' : '일반 메모장으로 돌아가기';
    renderScrapbookItems();
  } else {
    el.scrapbookWrapper.classList.remove('active');
    el.memoEditor.style.display = 'block';
    el.btnToggleScrapbook.classList.remove('active');
    el.btnToggleScrapbook.disabled = false;
    el.btnToggleScrapbook.textContent = '⊞ 스크랩북';
    el.btnToggleScrapbook.title = '스크랩북으로 전환';
    if (renderedNoteId !== note.id || el.memoEditor.innerHTML !== (note.htmlContent || '')) {
      el.memoEditor.innerHTML = note.htmlContent || '';
      renderedNoteId = note.id;
    }
    bindEditorCheckboxes();
  }

  updateStatsFromSelectionOrDoc();
}

function renderAll() {
  renderCategories();
  renderTabs();
  renderEditor();
  applySidebarState();
}

function applySidebarState() {
  const hidden = !!state.sidebarHidden;
  document.querySelector('.sidebar').classList.toggle('collapsed', hidden);
  const btn = document.getElementById('btnToggleSidebar');
  btn.classList.toggle('is-hidden', hidden);
  btn.setAttribute('aria-pressed', String(hidden));
  btn.title = hidden ? '사이드 메뉴 꺼내기' : '사이드 메뉴 숨기기';
}

function updateWrapButton() {
  const btn = document.getElementById('editWordWrap');
  btn.classList.toggle('active', !!state.wordWrap);
  btn.title = '자동 줄바꿈 ' + (state.wordWrap ? 'ON' : 'OFF') + ' (클릭하여 전환)';
}

function updateSaveButtonLabel() {
  if (externalSaveMode) {
    el.btnSaveNote.textContent = '외부 저장';
    el.btnSaveNote.classList.add('active');
    el.btnSaveNote.title = '클릭: .txt 외부 저장 / 1.5초 꾹 누르기: 저장으로 복귀';
  } else {
    el.btnSaveNote.textContent = '저장';
    el.btnSaveNote.classList.remove('active');
    el.btnSaveNote.title = '클릭: 내부 저장(Ctrl+S) / 1.5초 꾹 누르기: 외부 저장 전환';
  }
}

function syncCurrentNoteFromUI() {
  const note = getActiveNote();
  if (!note) return;
  note.title = el.noteTitleInput.value.trim() || note.createdAt || getNowString();
  note.category = el.noteCategorySelect.value;
  if (!note.isScrapbook) {
    note.htmlContent = el.memoEditor.innerHTML;
  }
}

function extractLinesFromElement(rootEl) {
  const lines = [];
  let currentLine = '';

  function walk(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const parts = node.nodeValue.split('\n');
      currentLine += parts[0];
      for (let i = 1; i < parts.length; i++) {
        lines.push(currentLine);
        currentLine = parts[i];
      }
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const tag = node.tagName;
      if (tag === 'BR') {
        lines.push(currentLine);
        currentLine = '';
        return;
      }
      const isBlock = ['DIV', 'P', 'H1', 'H2', 'H3', 'LI', 'BLOCKQUOTE'].includes(tag) || node.classList?.contains('memo-check-row');
      if (isBlock && currentLine.length > 0) {
        lines.push(currentLine);
        currentLine = '';
      }
      for (const child of node.childNodes) {
        walk(child);
      }
      if (isBlock) {
        lines.push(currentLine);
        currentLine = '';
      }
    }
  }

  walk(rootEl);
  if (lines.length === 0) lines.push(currentLine);
  else if (currentLine.length > 0) lines[lines.length - 1] += currentLine;
  return lines;
}

function updateStatsFromSelectionOrDoc() {
  const note = getActiveNote();
  if (!note) return;

  if (note.isScrapbook) {
    const textOnly = (note.scrapItems || [])
      .filter(i => i.type === 'text')
      .map(i => {
        const d = document.createElement('div');
        d.innerHTML = i.html || '';
        return d.innerText;
      }).join('\n');
    const sbLines = textOnly ? textOnly.split('\n') : [''];
    const joined = sbLines.join('');
    el.statusLine.textContent = sbLines.length;
    el.statusCol.textContent = sbLines[sbLines.length - 1].length + 1;
    el.statusCharsWithSpace.textContent = joined.length;
    el.statusCharsNoSpace.textContent = joined.replace(/\s/g, '').length;
    return;
  }

  const sel = window.getSelection();
  if (sel && sel.rangeCount > 0 && !sel.isCollapsed && el.memoEditor.contains(sel.anchorNode) && el.memoEditor.contains(sel.focusNode)) {
    const range = sel.getRangeAt(0);
    const fragment = range.cloneContents();
    const tempBox = document.createElement('div');
    tempBox.appendChild(fragment);

    const selLines = extractLinesFromElement(tempBox);
    const joinedSel = selLines.join('');
    el.statusLine.textContent = selLines.length;
    el.statusCol.textContent = selLines[selLines.length - 1].length;
    el.statusCharsWithSpace.textContent = joinedSel.length;
    el.statusCharsNoSpace.textContent = joinedSel.replace(/\s/g, '').length;
    return;
  }

  const allLines = extractLinesFromElement(el.memoEditor);
  while (allLines.length > 1 && allLines[allLines.length - 1] === '' && allLines[allLines.length - 2] === '') {
    allLines.pop();
  }
  const totalLines = allLines.length;
  const lastLine = allLines[totalLines - 1] || '';
  const joinedAll = allLines.join('');
  el.statusLine.textContent = totalLines;
  el.statusCol.textContent = lastLine.length + 1;
  el.statusCharsWithSpace.textContent = joinedAll.length;
  el.statusCharsNoSpace.textContent = joinedAll.replace(/\s/g, '').length;
}

function bindEditorCheckboxes() {
  el.memoEditor.querySelectorAll('.memo-check-row').forEach(row => {
    const cb = row.querySelector('input[type="checkbox"]');
    if (!cb) return;
    cb.onchange = () => {
      if (cb.checked) {
        cb.setAttribute('checked', 'checked');
        row.classList.add('checked');
      } else {
        cb.removeAttribute('checked');
        row.classList.remove('checked');
      }
      syncCurrentNoteFromUI();
      saveState();
    };
  });
}

/* URL(https://...) 입력 후 Space/Enter 시 자동 하이퍼링크 변환 */
function autoLinkBeforeCaret(containerEl) {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount || !sel.isCollapsed) return false;
  const range = sel.getRangeAt(0);
  const node = range.startContainer;
  if (!node || node.nodeType !== Node.TEXT_NODE) return false;
  if (!containerEl.contains(node) || node.parentElement?.closest('a')) return false;

  const textBefore = node.nodeValue.slice(0, range.startOffset);
  const match = textBefore.match(/(https?:\/\/[^\s<>"']+)$/);
  if (!match) return false;

  const url = match[1];
  const startIdx = range.startOffset - url.length;
  const urlRange = document.createRange();
  urlRange.setStart(node, startIdx);
  urlRange.setEnd(node, range.startOffset);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.textContent = url;

  urlRange.deleteContents();
  urlRange.insertNode(anchor);

  const afterRange = document.createRange();
  afterRange.setStartAfter(anchor);
  afterRange.collapse(true);
  sel.removeAllRanges();
  sel.addRange(afterRange);
  return true;
}

document.getElementById('btnInsertDatetime').addEventListener('mousedown', (e) => {
  e.preventDefault();
  el.memoEditor.focus();
  document.execCommand('insertText', false, getNowString());
  syncCurrentNoteFromUI();
  saveState();
  updateStatsFromSelectionOrDoc();
});

/* ---------- 서식 버튼: 제목 / 말머리 / 들여쓰기 / 서식 지우기 ---------- */
const ed = el.memoEditor;
const exec = (cmd, val = null) => document.execCommand(cmd, false, val);
const afterEdit = () => { syncCurrentNoteFromUI(); saveState(); updateStatsFromSelectionOrDoc(); };
const activeEditableRoot = () => {
  const active = document.activeElement;
  if (active && active.classList?.contains('sb-text-content')) return active;
  return ed;
};
const selEl = () => { const n = window.getSelection().anchorNode; return n && (n.nodeType === 1 ? n : n.parentElement); };
const currentLi = () => {
  const root = activeEditableRoot();
  const li = selEl()?.closest('li');
  return li && root.contains(li) ? li : null;
};
const inHeading = () => exec_q('formatBlock') === 'h2';
const exec_q = (cmd) => String(document.queryCommandValue(cmd)).toLowerCase();

document.getElementById('btnHeading').addEventListener('mousedown', (e) => {
  e.preventDefault();
  const root = activeEditableRoot();
  root.focus();
  exec('formatBlock', inHeading() ? 'div' : 'H2');
  afterEdit();
});

document.getElementById('btnClearFormat').addEventListener('mousedown', (e) => {
  e.preventDefault();
  const root = activeEditableRoot();
  root.focus();
  if (inHeading()) exec('formatBlock', 'div');
  exec('removeFormat');
  afterEdit();
});

function applyList(kind) {
  const root = activeEditableRoot();
  root.focus();
  const cur = currentLi()?.parentElement;
  const curKind = !cur ? null : cur.tagName === 'OL' ? 'ol' : cur.classList.contains('check-list') ? 'check' : 'ul';
  const cmd = kind === 'ol' ? 'insertOrderedList' : 'insertUnorderedList';
  const same = curKind === kind;
  if (!curKind || same || (curKind === 'ol') !== (kind === 'ol')) exec(cmd);
  if (!same) currentLi()?.parentElement.classList.toggle('check-list', kind === 'check');
  afterEdit();
}
document.querySelectorAll('#bulletPanel [data-list]').forEach(item => {
  item.addEventListener('mousedown', (e) => { e.preventDefault(); applyList(item.dataset.list); });
});

function indentSel(dir) {
  const root = activeEditableRoot();
  root.focus();
  const sel = window.getSelection();
  if (!sel.rangeCount) return;
  if (!currentLi() && !selEl()?.closest('blockquote')) {
    if (selEl() === root) exec('formatBlock', 'div');
    const range = sel.getRangeAt(0);
    const blocks = [...root.querySelectorAll('div, p, h2')]
      .filter(b => range.intersectsNode(b) && !b.querySelector('div, p, h2, ul, ol, blockquote'));
    if (dir > 0 && blocks.some(b => b.classList.contains('out'))) {
      blocks.forEach(b => b.classList.remove('out'));
      return afterEdit();
    }
    if (dir < 0 && blocks.length) {
      blocks.forEach(b => b.classList.add('out'));
      return afterEdit();
    }
  }
  exec(dir > 0 ? 'indent' : 'outdent');
  afterEdit();
}
['btnIndent', 'btnOutdent'].forEach(id => {
  document.getElementById(id).addEventListener('mousedown', (e) => {
    e.preventDefault();
    indentSel(id === 'btnIndent' ? 1 : -1);
  });
});

ed.addEventListener('keydown', (e) => {
  if (e.key === ' ' || e.key === 'Enter') {
    if (autoLinkBeforeCaret(ed)) {
      afterEdit();
    }
  }
  if (e.key === 'Tab') {
    e.preventDefault();
    indentSel(e.shiftKey ? -1 : 1);
  } else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'y') {
    e.preventDefault();
    exec('redo');
  } else if (e.key === 'Enter') {
    setTimeout(() => currentLi()?.classList.remove('done'));
  }
});

ed.addEventListener('mousedown', (e) => {
  const li = e.target;
  if (li.tagName === 'LI' && li.closest('ul.check-list') && e.offsetX < 0) {
    e.preventDefault();
    li.classList.toggle('done');
    afterEdit();
  }
});


/* scrapbook-core.js — 스크랩북: 연결선, 카드 목록 그리기 (투명 배경, 링크, 코드 조각 포함) */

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

/* 코드 구문 색상 강조 하이라이터 (검은 바탕용) */
function highlightCodeSyntax(code) {
  let html = escapeHtml(code || '');
  const placeholders = [];
  const stash = (cls, text) => {
    const token = `__TOK_${placeholders.length}__`;
    placeholders.push(`<span class="${cls}">${text}</span>`);
    return token;
  };

  // 주석 & 문자열 먼저 분리
  html = html.replace(/(\/\*[\s\S]*?\*\/|\/\/[^\n]*|#[^\n]*)/g, m => stash('tok-com', m));
  html = html.replace(/(`[^`]*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/g, m => stash('tok-str', m));

  // 키워드, 숫자, 함수 호출 강조
  html = html.replace(
    /\b(const|let|var|function|return|if|else|for|while|switch|case|break|continue|class|extends|new|import|from|export|default|async|await|try|catch|finally|throw|typeof|instanceof|def|elif|lambda|pass|True|False|None|public|private|static|void|int|float|double|boolean|String)\b/g,
    '<span class="tok-kw">$1</span>'
  );
  html = html.replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="tok-num">$1</span>');
  html = html.replace(/\b([a-zA-Z_$][\w$]*)(?=\s*\()/g, '<span class="tok-fn">$1</span>');

  html = html.replace(/__TOK_(\d+)__/g, (_, idx) => placeholders[Number(idx)]);
  return html;
}

function buildCodeCardContent(container, item) {
  const wrap = document.createElement('div');
  wrap.className = 'sb-code-wrap';

  const toolbar = document.createElement('div');
  toolbar.className = 'sb-code-toolbar';
  toolbar.innerHTML = `<span>CODE</span>`;

  const toggleBtn = document.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.className = 'sb-code-toggle-btn';
  toggleBtn.textContent = '편집';

  const viewPre = document.createElement('pre');
  viewPre.className = 'sb-code-view';
  viewPre.innerHTML = highlightCodeSyntax(item.code || '// 코드를 입력하세요');

  const editorArea = document.createElement('textarea');
  editorArea.className = 'sb-code-editor';
  editorArea.value = item.code || '// 코드를 입력하세요';
  editorArea.style.display = 'none';
  editorArea.spellcheck = false;

  let editing = false;
  const setEditing = (flag) => {
    editing = flag;
    if (editing) {
      viewPre.style.display = 'none';
      editorArea.style.display = 'block';
      toggleBtn.textContent = '완료';
      editorArea.focus();
    } else {
      item.code = editorArea.value;
      viewPre.innerHTML = highlightCodeSyntax(item.code || '// 코드를 입력하세요');
      editorArea.style.display = 'none';
      viewPre.style.display = 'block';
      toggleBtn.textContent = '편집';
      saveState();
    }
  };

  toggleBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setEditing(!editing);
  });

  viewPre.addEventListener('dblclick', (e) => {
    e.stopPropagation();
    setEditing(true);
  });

  editorArea.addEventListener('input', () => {
    item.code = editorArea.value;
    saveState(false);
  });

  editorArea.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const s = editorArea.selectionStart;
      const end = editorArea.selectionEnd;
      editorArea.value = editorArea.value.slice(0, s) + '  ' + editorArea.value.slice(end);
      editorArea.selectionStart = editorArea.selectionEnd = s + 2;
      item.code = editorArea.value;
    }
  });

  editorArea.addEventListener('mousedown', (e) => e.stopPropagation());
  viewPre.addEventListener('mousedown', (e) => e.stopPropagation());

  toolbar.appendChild(toggleBtn);
  wrap.appendChild(toolbar);
  wrap.appendChild(viewPre);
  wrap.appendChild(editorArea);
  container.appendChild(wrap);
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
      audio: 'AUDIO',
      link: 'LINK',
      code: 'CODE'
    };
    const labelText = item.label || labelMap[item.type] || 'CARD';
    const linkBadgeHtml = item.linkUrl
      ? `<a class="sb-item-link-badge" href="${escapeHtml(item.linkUrl)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(item.linkUrl)}">🔗 링크</a>`
      : '';

    const handle = document.createElement('div');
    handle.className = 'sb-item-handle';
    handle.innerHTML = `<span class="sb-item-title-group"><span>${escapeHtml(labelText)}</span>${linkBadgeHtml}</span><span class="sb-item-del" title="삭제">✕</span>`;

    handle.querySelector('.sb-item-del').addEventListener('click', (e) => {
      e.stopPropagation();
      note.scrapItems = note.scrapItems.filter(i => i.id !== item.id);
      if (Array.isArray(note.scrapConnectors)) {
        note.scrapConnectors = note.scrapConnectors.filter(c => c.fromId !== item.id && c.toId !== item.id);
      }
      if (selectedSbItemId === item.id) selectedSbItemId = null;
      saveState();
      renderAll();
    });

    div.appendChild(handle);

    if (item.type === 'text') {
      const content = document.createElement('div');
      content.className = 'sb-text-content';
      content.contentEditable = 'true';
      content.innerHTML = item.html || '내용을 입력하세요';
      content.addEventListener('keydown', (e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          if (autoLinkBeforeCaret(content)) {
            item.html = content.innerHTML;
            saveState();
          }
        }
      });
      content.addEventListener('mousedown', (e) => {
        const li = e.target;
        if (li.tagName === 'LI' && li.closest('ul.check-list') && e.offsetX < 0) {
          e.preventDefault();
          li.classList.toggle('done');
          item.html = content.innerHTML;
          saveState();
        }
      });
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

    } else if (item.type === 'link') {
      const linkCard = document.createElement('a');
      linkCard.className = 'sb-link-card';
      linkCard.href = item.url;
      linkCard.target = '_blank';
      linkCard.rel = 'noopener noreferrer';
      linkCard.innerHTML = `
        <div class="sb-link-label">${escapeHtml(item.linkTitle || item.url)}</div>
        <div class="sb-link-url">${escapeHtml(item.url)}</div>
      `;
      div.appendChild(linkCard);

    } else if (item.type === 'code') {
      buildCodeCardContent(div, item);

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

    div.addEventListener('dblclick', (e) => {
      if (item.linkUrl && !e.target.closest('.sb-item-del') && !e.target.closest('.sb-text-content')) {
        window.open(item.linkUrl, '_blank', 'noopener,noreferrer');
      }
    });

    handle.addEventListener('mousedown', (e) => {
      if (e.target.classList.contains('sb-item-del') || e.target.closest('.sb-item-link-badge')) return;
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


/* scrapbook-cards.js — 스크랩북: 그림판 / 표 / 오디오 카드 내부 기능 */

function buildDrawCardContent(container, item) {
  const wrap = document.createElement('div');
  wrap.className = 'sb-draw-wrap';

  let brushColor = '#1a1a1a';
  let brushSize = 2;

  const bar = document.createElement('div');
  bar.className = 'sb-draw-toolbar';

  const colorsDiv = document.createElement('div');
  colorsDiv.className = 'sb-draw-colors';
  const palette = [
    { color: '#1a1a1a', label: '검정' },
    { color: '#777777', label: '회색' },
    { color: '#fdfdfd', label: '흰색(지우개)' }
  ];

  palette.forEach((p, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sb-swatch-btn' + (idx === 0 ? ' active' : '');
    btn.style.background = p.color;
    btn.title = p.label;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      brushColor = p.color;
      colorsDiv.querySelectorAll('.sb-swatch-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
    colorsDiv.appendChild(btn);
  });

  const sizesDiv = document.createElement('div');
  sizesDiv.className = 'sb-draw-sizes';
  [2, 5, 10].forEach((sz, idx) => {
    const sBtn = document.createElement('button');
    sBtn.type = 'button';
    sBtn.className = 'sb-mini-btn' + (idx === 0 ? ' active' : '');
    sBtn.textContent = `${sz}px`;
    sBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      brushSize = sz;
      sizesDiv.querySelectorAll('.sb-mini-btn').forEach(b => b.classList.remove('active'));
      sBtn.classList.add('active');
    });
    sizesDiv.appendChild(sBtn);
  });

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'sb-mini-btn';
  clearBtn.textContent = '지우기';

  bar.appendChild(colorsDiv);
  bar.appendChild(sizesDiv);
  bar.appendChild(clearBtn);

  const canvas = document.createElement('canvas');
  canvas.className = 'sb-draw-canvas';
  canvas.width = Math.max(200, item.w - 2);
  canvas.height = Math.max(120, item.h - 54);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (item.dataUrl) {
    const img = new Image();
    img.onload = () => ctx.drawImage(img, 0, 0);
    img.src = item.dataUrl;
  }

  clearBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    item.dataUrl = canvas.toDataURL('image/png');
    saveState();
  });

  let drawing = false;
  const getPos = (ev) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (ev.clientX - rect.left) * scaleX,
      y: (ev.clientY - rect.top) * scaleY
    };
  };

  canvas.addEventListener('pointerdown', (ev) => {
    if (connectMode) return;
    ev.stopPropagation();
    drawing = true;
    canvas.setPointerCapture(ev.pointerId);
    const pos = getPos(ev);
    ctx.strokeStyle = brushColor;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    ctx.lineTo(pos.x + 0.1, pos.y + 0.1);
    ctx.stroke();
  });

  canvas.addEventListener('pointermove', (ev) => {
    if (!drawing) return;
    ev.stopPropagation();
    const pos = getPos(ev);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  });

  const endStroke = (ev) => {
    if (!drawing) return;
    drawing = false;
    try { canvas.releasePointerCapture(ev.pointerId); } catch (_) {}
    item.dataUrl = canvas.toDataURL('image/png');
    saveState();
  };

  canvas.addEventListener('pointerup', endStroke);
  canvas.addEventListener('pointercancel', endStroke);

  wrap.appendChild(bar);
  wrap.appendChild(canvas);
  container.appendChild(wrap);
}

function buildTableCardContent(container, item) {
  if (!Array.isArray(item.cells) || item.cells.length === 0) {
    item.cells = [
      ['항목 1', '항목 2', '항목 3'],
      ['', '', ''],
      ['', '', '']
    ];
  }

  const wrap = document.createElement('div');
  wrap.className = 'sb-table-wrap';

  const bar = document.createElement('div');
  bar.className = 'sb-table-toolbar';

  const actions = [
    {
      label: '+행',
      fn: () => {
        const cols = item.cells[0]?.length || 3;
        item.cells.push(new Array(cols).fill(''));
      }
    },
    {
      label: '-행',
      fn: () => {
        if (item.cells.length > 1) item.cells.pop();
      }
    },
    {
      label: '+열',
      fn: () => {
        item.cells.forEach(row => row.push(''));
      }
    },
    {
      label: '-열',
      fn: () => {
        if ((item.cells[0]?.length || 0) > 1) {
          item.cells.forEach(row => row.pop());
        }
      }
    }
  ];

  actions.forEach(act => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sb-mini-btn';
    btn.textContent = act.label;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      act.fn();
      saveState();
      renderScrapbookItems();
    });
    bar.appendChild(btn);
  });

  const scroll = document.createElement('div');
  scroll.className = 'sb-table-scroll';

  const table = document.createElement('table');
  table.className = 'sb-table';

  item.cells.forEach((rowArr, rIdx) => {
    const tr = document.createElement('tr');
    rowArr.forEach((cellHtml, cIdx) => {
      const td = document.createElement('td');
      td.contentEditable = 'true';
      td.innerHTML = cellHtml;
      td.addEventListener('input', () => {
        item.cells[rIdx][cIdx] = td.innerHTML;
        saveState();
      });
      td.addEventListener('mousedown', (e) => e.stopPropagation());
      tr.appendChild(td);
    });
    table.appendChild(tr);
  });

  scroll.appendChild(table);
  wrap.appendChild(bar);
  wrap.appendChild(scroll);
  container.appendChild(wrap);
}

function buildAudioCardContent(container, item) {
  const wrap = document.createElement('div');
  wrap.className = 'sb-audio-wrap';

  const titleEl = document.createElement('div');
  titleEl.className = 'sb-audio-title';
  titleEl.textContent = item.title || '녹음 대기 중';

  const controlsRow = document.createElement('div');
  controlsRow.className = 'sb-audio-controls';

  const playBtn = document.createElement('button');
  playBtn.type = 'button';
  playBtn.className = 'sb-mini-btn';
  playBtn.textContent = '▶';
  playBtn.disabled = !item.src;

  const seekInput = document.createElement('input');
  seekInput.type = 'range';
  seekInput.className = 'sb-audio-seek';
  seekInput.min = 0;
  seekInput.max = 100;
  seekInput.value = 0;
  seekInput.disabled = !item.src;

  const timeEl = document.createElement('span');
  timeEl.className = 'sb-audio-time';
  timeEl.textContent = '00:00 / 00:00';

  const audioEl = new Audio();
  if (item.src) {
    audioEl.src = item.src;
  }

  audioEl.addEventListener('loadedmetadata', () => {
    timeEl.textContent = `00:00 / ${formatDuration(audioEl.duration)}`;
  });

  audioEl.addEventListener('timeupdate', () => {
    if (audioEl.duration) {
      seekInput.value = (audioEl.currentTime / audioEl.duration) * 100;
      timeEl.textContent = `${formatDuration(audioEl.currentTime)} / ${formatDuration(audioEl.duration)}`;
    }
  });

  audioEl.addEventListener('ended', () => {
    playBtn.textContent = '▶';
    seekInput.value = 0;
  });

  playBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!audioEl.src) return;
    if (audioEl.paused) {
      audioEl.play();
      playBtn.textContent = '❚❚';
    } else {
      audioEl.pause();
      playBtn.textContent = '▶';
    }
  });

  seekInput.addEventListener('input', (e) => {
    e.stopPropagation();
    if (audioEl.duration) {
      audioEl.currentTime = (Number(seekInput.value) / 100) * audioEl.duration;
    }
  });

  controlsRow.appendChild(playBtn);
  controlsRow.appendChild(seekInput);
  controlsRow.appendChild(timeEl);

  const actionsRow = document.createElement('div');
  actionsRow.className = 'sb-audio-actions';

  const recBtn = document.createElement('button');
  recBtn.type = 'button';
  recBtn.className = 'sb-mini-btn';
  recBtn.textContent = '● 녹음';

  const fileBtn = document.createElement('button');
  fileBtn.type = 'button';
  fileBtn.className = 'sb-mini-btn';
  fileBtn.textContent = '파일 변경';

  const localFileInput = document.createElement('input');
  localFileInput.type = 'file';
  localFileInput.accept = 'audio/*';
  localFileInput.style.display = 'none';

  fileBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    localFileInput.click();
  });

  localFileInput.addEventListener('change', (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      item.src = ev.target.result;
      item.title = f.name;
      saveState();
      renderScrapbookItems();
      showToast('음원 파일이 적용되었습니다.');
    };
    reader.readAsDataURL(f);
  });

  let recorder = null;
  let chunks = [];

  recBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (recorder && recorder.state === 'recording') {
      recorder.stop();
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast('이 브라우저에서는 마이크 녹음을 지원하지 않습니다.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunks = [];
      recorder = new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onload = (ev) => {
          item.src = ev.target.result;
          item.title = `녹음_${getNowString().replace(/[: ]/g, '-')}`;
          saveState();
          renderScrapbookItems();
          showToast('녹음이 저장되었습니다.');
        };
        reader.readAsDataURL(blob);
      };

      recorder.start();
      recBtn.innerHTML = '<span class="sb-rec-dot"></span>중지';
      titleEl.textContent = '녹음 중...';
    } catch (err) {
      showToast('마이크 권한이 거부되었거나 장치를 찾을 수 없습니다.');
    }
  });

  actionsRow.appendChild(recBtn);
  actionsRow.appendChild(fileBtn);
  actionsRow.appendChild(localFileInput);

  wrap.appendChild(titleEl);
  wrap.appendChild(controlsRow);
  wrap.appendChild(actionsRow);
  container.appendChild(wrap);
}


/* scrapbook-tools.js — 스크랩북: 플로팅 바 좌우 드래그, 카드 이동·크기조절, 개체 추가(링크/코드 포함), 우클릭 메뉴 */

/* 스크랩북 하단 플로팅 바 좌우 드래그 이동 */
(function initFloatingBarHorizontalDrag() {
  const bar = el.sbFloatingBar;
  const wrapper = el.scrapbookWrapper;
  if (!bar || !wrapper) return;

  let draggingBar = false;
  let startX = 0;
  let baseOffsetX = 0;

  bar.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, select, input, .more-popover-card, .dropdown-panel')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    draggingBar = true;
    startX = e.clientX;
    baseOffsetX = parseFloat(bar.style.getPropertyValue('--sb-bar-x')) || 0;
    bar.classList.add('dragging');
    bar.setPointerCapture(e.pointerId);
  });

  bar.addEventListener('pointermove', (e) => {
    if (!draggingBar) return;
    const maxShift = Math.max(0, (wrapper.clientWidth - bar.offsetWidth) / 2 - 12);
    const rawShift = baseOffsetX + (e.clientX - startX);
    const clampedShift = Math.max(-maxShift, Math.min(maxShift, rawShift));
    bar.style.setProperty('--sb-bar-x', `${Math.round(clampedShift)}px`);
  });

  const stopBarDrag = (e) => {
    if (!draggingBar) return;
    draggingBar = false;
    bar.classList.remove('dragging');
    try { bar.releasePointerCapture(e.pointerId); } catch (_) {}
  };

  bar.addEventListener('pointerup', stopBarDrag);
  bar.addEventListener('pointercancel', stopBarDrag);
})();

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

function normalizeHttpUrl(rawUrl) {
  let url = (rawUrl || '').trim();
  if (!url) return '';
  if (!/^https?:\/\//i.test(url)) {
    url = 'https://' + url;
  }
  return url;
}

function addScrapbookLink(rawUrl, linkTitle = '', x = 70, y = 70) {
  const note = getActiveNote();
  if (!note) return;
  if (!note.scrapItems) note.scrapItems = [];
  const url = normalizeHttpUrl(rawUrl);
  if (!url) return;
  const newItem = {
    id: 'sb_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    type: 'link',
    x, y, w: 280, h: 92,
    url,
    linkTitle: (linkTitle || '').trim() || url
  };
  note.scrapItems.push(newItem);
  selectedSbItemId = newItem.id;
  saveState();
  renderAll();
}

function addScrapbookCode(code = '// 코드를 입력하세요\nfunction hello() {\n  return "SOFT MEMO";\n}', x = 70, y = 70) {
  const note = getActiveNote();
  if (!note) return;
  if (!note.scrapItems) note.scrapItems = [];
  const newItem = {
    id: 'sb_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    type: 'code',
    x, y, w: 340, h: 200,
    code
  };
  note.scrapItems.push(newItem);
  selectedSbItemId = newItem.id;
  saveState();
  renderAll();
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

if (document.getElementById('ctxAddLink')) {
  document.getElementById('ctxAddLink').addEventListener('click', () => {
    el.sbContextMenu.classList.remove('show');
    openLinkModalForSelectionOrNew(ctxPos);
  });
}

if (document.getElementById('ctxAddCode')) {
  document.getElementById('ctxAddCode').addEventListener('click', () => {
    el.sbContextMenu.classList.remove('show');
    addScrapbookCode(undefined, ctxPos.x, ctxPos.y);
  });
}


/* menu.js — 플로팅 버튼 메뉴, 드롭다운/팝오버(다시 클릭 시 닫기 보장), 외부 저장, 줄바꿈 */

el.btnFabToggle.addEventListener('click', (e) => {
  e.stopPropagation();
  const willOpen = !el.verticalMenuPopup.classList.contains('show');
  el.verticalMenuPopup.classList.toggle('show', willOpen);
  el.btnFabToggle.classList.toggle('active', willOpen);
  if (willOpen) {
    setTimeout(() => el.menuSearchInput.focus(), 40);
  }
});

el.menuSearchInput.addEventListener('click', (e) => e.stopPropagation());
el.menuSearchInput.addEventListener('input', (e) => {
  state.searchQuery = e.target.value;
  renderTabs();
});

document.getElementById('btnMenuFile').addEventListener('click', (e) => {
  e.stopPropagation();
  document.getElementById('fileSubmenu').classList.toggle('show');
});

document.getElementById('btnMenuEdit').addEventListener('click', (e) => {
  e.stopPropagation();
  document.getElementById('editSubmenu').classList.toggle('show');
});

function createNewNote() {
  syncCurrentNoteFromUI();
  const now = getNowString();
  const isBookmarkFilter = state.filterCategory === BOOKMARK_CAT;
  const defaultCat = (state.filterCategory !== 'ALL' && state.filterCategory !== HIDDEN_FILTER_KEY && !isBookmarkFilter)
    ? state.filterCategory
    : (state.categories.includes('미분류') ? '미분류' : state.categories[0]);
  const newNote = {
    id: 'note_' + Date.now(),
    title: now,
    category: defaultCat,
    bookmarked: isBookmarkFilter,
    htmlContent: '',
    isScrapbook: false,
    scrapItems: [],
    scrapConnectors: [],
    hidden: false,
    pinned: false,
    createdAt: now,
    updatedAt: now
  };
  state.notes.unshift(newNote);
  state.activeNoteId = newNote.id;
  saveState();
  renderAll();
  el.memoEditor.focus();
}

document.getElementById('btnMenuNew').addEventListener('click', createNewNote);
document.getElementById('btnNewNote').addEventListener('click', createNewNote);

/* Popover & Dropdown 초기화 ('...' 버튼 및 미디어 버튼 재클릭 시 닫힘 보장) */
function setupToolbarDropdown(btnId, panelId) {
  const btn = document.getElementById(btnId);
  const panel = document.getElementById(panelId);
  if (!btn || !panel) return;
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = panel.classList.contains('show');
    if (!panel.closest('.more-popover-card')) {
      document.querySelectorAll('.dropdown-panel, .more-popover-card').forEach(p => {
        if (p !== panel) p.classList.remove('show');
      });
    } else {
      panel.closest('.more-popover-card').querySelectorAll('.dropdown-panel').forEach(p => {
        if (p !== panel) p.classList.remove('show');
      });
    }
    panel.classList.toggle('show', !isOpen);
  });
}

setupToolbarDropdown('btnMoreFormat', 'moreFormatPanel');
setupToolbarDropdown('btnTextColor', 'textColorPanel');
setupToolbarDropdown('btnBgColor', 'bgColorPanel');
setupToolbarDropdown('btnBullet', 'bulletPanel');
setupToolbarDropdown('btnSbMediaMenu', 'sbMediaPanel');

document.getElementById('moreFormatPanel').addEventListener('click', (e) => e.stopPropagation());
document.getElementById('sbMediaPanel').addEventListener('click', (e) => e.stopPropagation());

document.addEventListener('click', (e) => {
  if (!e.target.closest('.dropdown-wrap')) {
    document.querySelectorAll('.dropdown-panel, .more-popover-card').forEach(p => p.classList.remove('show'));
  }
  if (!e.target.closest('#fabAnchor')) {
    el.verticalMenuPopup.classList.remove('show');
    el.btnFabToggle.classList.remove('active');
  }
  if (!e.target.closest('#sbContextMenu')) {
    el.sbContextMenu.classList.remove('show');
  }
});

function toggleFormToolbar() {
  state.formOpen = !state.formOpen;
  el.formatToolbar.classList.toggle('open', state.formOpen);
  el.btnMenuForm.classList.toggle('active', state.formOpen);
  saveState(false);
}
document.getElementById('btnMenuForm').addEventListener('click', toggleFormToolbar);

function saveExternal() {
  syncCurrentNoteFromUI();
  const note = getActiveNote();
  if (!note) return;
  const plainText = note.isScrapbook
    ? (note.scrapItems || []).filter(i => i.type === 'text').map(i => {
      const d = document.createElement('div');
      d.innerHTML = i.html || '';
      return d.innerText;
    }).join('\n\n')
    : el.memoEditor.innerText;

  const blob = new Blob([plainText], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  const safeTitle = (note.title || 'memo').replace(/[\\/:*?"<>|]/g, '_');
  a.href = URL.createObjectURL(blob);
  a.download = `${safeTitle}.txt`;
  a.click();
  URL.revokeObjectURL(a.href);
  showTopStatus(`외부 저장됨 (${getNowString().split(' ')[1]})`);
  showToast('외부(.txt) 파일로 저장되었습니다.');
}
document.getElementById('fileExternalSave').addEventListener('click', saveExternal);

document.getElementById('fileRestore').addEventListener('click', () => {
  createSampleNotes();
  exitSelectionMode();
  saveState();
  renderAll();
  showToast('기본 상태로 복원되었습니다.');
});

/* 새로고침 기능 유지 (하단 상태바 버튼이 없더라도 F5/새로고침 시 상단 타이틀 바 우측 안내) */
function handleAppRefreshNotice() {
  syncCurrentNoteFromUI();
  saveState(false);
  renderAll();
  showTopStatus(`새로고침됨 (${getNowString().split(' ')[1]})`);
}

document.getElementById('editWordWrap').addEventListener('click', () => {
  state.wordWrap = !state.wordWrap;
  el.memoEditor.classList.toggle('nowrap', !state.wordWrap);
  updateWrapButton();
  saveState(false);
});


/* dialogs.js — 찾기/바꾸기, 카테고리 관리, 임베드/링크 입력 창 */

const findModal = document.getElementById('findModal');
document.getElementById('editFindReplace').addEventListener('click', () => {
  findModal.classList.add('show');
  document.getElementById('findInput').focus();
});
document.getElementById('closeFindModal').addEventListener('click', () => findModal.classList.remove('show'));

function noteContainsQuery(note, query) {
  return getNoteSearchableText(note).includes(query.toLowerCase());
}

document.getElementById('btnDoFind').addEventListener('click', () => {
  syncCurrentNoteFromUI();
  const query = document.getElementById('findInput').value;
  if (!query) {
    showToast('찾을 내용을 입력하세요.');
    return;
  }

  if (searchIndex.lastQuery !== query) {
    searchIndex.lastQuery = query;
    searchIndex.lastNoteIdx = -1;
  }

  const total = state.notes.length;
  let foundIdx = -1;
  for (let offset = 1; offset <= total; offset++) {
    const idx = (searchIndex.lastNoteIdx + offset) % total;
    if (noteContainsQuery(state.notes[idx], query)) {
      foundIdx = idx;
      break;
    }
  }

  if (foundIdx !== -1) {
    searchIndex.lastNoteIdx = foundIdx;
    state.notes[foundIdx].hidden = false;
    state.activeNoteId = state.notes[foundIdx].id;
    saveState(false);
    renderAll();
    window.find(query, false, false, true);
    showToast(`"${query}" 단어가 포함된 메모를 찾았습니다. (${foundIdx + 1}/${total})`);
  } else {
    showToast(`전체 메모에서 "${query}"를 찾을 수 없습니다.`);
  }
});

document.getElementById('btnDoReplace').addEventListener('click', () => {
  syncCurrentNoteFromUI();
  const findVal = document.getElementById('findInput').value;
  const repVal = document.getElementById('replaceInput').value;

  if (!findVal) {
    showToast('찾을 내용을 입력하세요.');
    return;
  }

  if (findVal && repVal) {
    const replaceAll = confirm('전체 메모에서 일치하는 내용을 모두 바꾸시겠습니까?\n\n[확인] 전체 바꾸기 / [취소] 하나씩 바꾸기');
    const escaped = findVal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regexAll = new RegExp(escaped, 'g');
    const regexOne = new RegExp(escaped);

    if (replaceAll) {
      let changedNotes = 0;
      state.notes.forEach(n => {
        const before = n.htmlContent || '';
        const after = before.replace(regexAll, escapeHtml(repVal));
        if (before !== after) {
          n.htmlContent = after;
          changedNotes++;
        }
      });
      saveState();
      renderAll();
      showToast(`${changedNotes}개 메모에서 전체 바꾸기를 완료했습니다.`);
    } else {
      let replacedOne = false;
      for (const n of state.notes) {
        const before = n.htmlContent || '';
        if (regexOne.test(before)) {
          n.htmlContent = before.replace(regexOne, escapeHtml(repVal));
          state.activeNoteId = n.id;
          replacedOne = true;
          break;
        }
      }
      if (replacedOne) {
        saveState();
        renderAll();
        showToast('일치하는 항목 1개를 바꿨습니다.');
      } else {
        showToast('바꿀 대상을 찾지 못했습니다.');
      }
    }
  } else {
    showToast('찾을 내용과 바꿀 내용을 모두 입력해 주세요.');
  }
});

const catModal = document.getElementById('catModal');
function renderCatManageList() {
  const list = document.getElementById('catManageList');
  list.innerHTML = '';
  state.categories.forEach((cat, idx) => {
    const row = document.createElement('div');
    row.className = 'cat-manage-item';
    row.innerHTML = `
      <span>${escapeHtml(cat)}</span>
      <div style="display:flex; gap:6px;">
        <button class="neu-btn" style="height:26px; min-height:26px; padding:0 8px; font-size:11px;" data-edit="${idx}">수정</button>
        ${state.categories.length > 1 ? `<button class="neu-btn" style="height:26px; min-height:26px; padding:0 8px; font-size:11px;" data-del="${idx}">삭제</button>` : ''}
      </div>
    `;
    list.appendChild(row);
  });

  list.querySelectorAll('[data-edit]').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.edit);
      const oldName = state.categories[idx];
      const newName = prompt('새 카테고리 이름을 입력하세요:', oldName);
      if (newName && newName.trim() && newName.trim() !== oldName) {
        const trimmed = newName.trim();
        if (trimmed === BOOKMARK_CAT) {
          showToast('북마크는 별도 중복 분류로 기본 제공됩니다.');
          return;
        }
        state.categories[idx] = trimmed;
        state.notes.forEach(n => { if (n.category === oldName) n.category = trimmed; });
        saveState();
        renderCatManageList();
        renderAll();
      }
    });
  });

  list.querySelectorAll('[data-del]').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.del);
      const target = state.categories[idx];
      state.categories.splice(idx, 1);
      const fallback = state.categories[0] || '미분류';
      state.notes.forEach(n => { if (n.category === target) n.category = fallback; });
      saveState();
      renderCatManageList();
      renderAll();
    });
  });
}

document.getElementById('fileCatManage').addEventListener('click', () => {
  renderCatManageList();
  catModal.classList.add('show');
});
document.getElementById('closeCatModal').addEventListener('click', () => catModal.classList.remove('show'));

document.getElementById('btnAddCat').addEventListener('click', () => {
  const input = document.getElementById('newCatInput');
  const val = input.value.trim();
  if (!val) return;
  if (val === BOOKMARK_CAT || state.categories.includes(val)) {
    showToast('이미 존재하는 카테고리입니다.');
    return;
  }
  state.categories.push(val);
  input.value = '';
  saveState();
  renderCatManageList();
  renderAll();
});

const embedModal = document.getElementById('embedModal');
document.getElementById('btnSbAddEmbed').addEventListener('click', () => {
  document.getElementById('sbMediaPanel').classList.remove('show');
  embedModal.classList.add('show');
  document.getElementById('embedUrlInput').focus();
});
document.getElementById('closeEmbedModal').addEventListener('click', () => embedModal.classList.remove('show'));
document.getElementById('btnConfirmEmbed').addEventListener('click', () => {
  const urlVal = document.getElementById('embedUrlInput').value.trim();
  if (!urlVal) return;
  addScrapbookEmbed(urlVal);
  document.getElementById('embedUrlInput').value = '';
  embedModal.classList.remove('show');
});

/* 링크 추가 및 선택된 개체(이미지/텍스트 등) 하이퍼링크 연결 모달 */
const linkModal = document.getElementById('linkModal');
let pendingLinkInsertPos = null;

function openLinkModalForSelectionOrNew(customPos = null) {
  const note = getActiveNote();
  const targetItem = note?.scrapItems?.find(i => i.id === selectedSbItemId) || null;
  const titleEl = document.getElementById('linkModalTitle');
  const urlInput = document.getElementById('linkUrlInput');
  const labelInput = document.getElementById('linkLabelInput');
  const removeBtn = document.getElementById('btnRemoveLink');

  pendingLinkInsertPos = customPos;

  if (targetItem && targetItem.type !== 'link') {
    titleEl.textContent = '선택 개체에 하이퍼링크 연결';
    urlInput.value = targetItem.linkUrl || '';
    labelInput.style.display = 'none';
    removeBtn.style.display = targetItem.linkUrl ? 'inline-flex' : 'none';
  } else if (targetItem && targetItem.type === 'link') {
    titleEl.textContent = '링크 수정';
    urlInput.value = targetItem.url || '';
    labelInput.style.display = 'block';
    labelInput.value = targetItem.linkTitle || '';
    removeBtn.style.display = 'none';
  } else {
    titleEl.textContent = '링크 추가';
    urlInput.value = '';
    labelInput.style.display = 'block';
    labelInput.value = '';
    removeBtn.style.display = 'none';
  }

  linkModal.classList.add('show');
  setTimeout(() => urlInput.focus(), 30);
}

if (document.getElementById('btnSbAddLink')) {
  document.getElementById('btnSbAddLink').addEventListener('click', () => {
    document.getElementById('sbMediaPanel').classList.remove('show');
    openLinkModalForSelectionOrNew();
  });
}

if (document.getElementById('closeLinkModal')) {
  document.getElementById('closeLinkModal').addEventListener('click', () => {
    linkModal.classList.remove('show');
  });
}

if (document.getElementById('btnRemoveLink')) {
  document.getElementById('btnRemoveLink').addEventListener('click', () => {
    const note = getActiveNote();
    const targetItem = note?.scrapItems?.find(i => i.id === selectedSbItemId);
    if (targetItem) {
      delete targetItem.linkUrl;
      saveState();
      renderAll();
      showToast('하이퍼링크가 해제되었습니다.');
    }
    linkModal.classList.remove('show');
  });
}

if (document.getElementById('btnConfirmLink')) {
  document.getElementById('btnConfirmLink').addEventListener('click', () => {
    const rawUrl = document.getElementById('linkUrlInput').value.trim();
    const url = normalizeHttpUrl(rawUrl);
    if (!url) {
      showToast('링크 주소를 입력하세요.');
      return;
    }
    const labelVal = document.getElementById('linkLabelInput').value.trim();
    const note = getActiveNote();
    const targetItem = note?.scrapItems?.find(i => i.id === selectedSbItemId) || null;

    if (targetItem && targetItem.type !== 'link') {
      targetItem.linkUrl = url;
      saveState();
      renderAll();
      showToast('선택된 개체에 하이퍼링크가 연결되었습니다.');
    } else if (targetItem && targetItem.type === 'link') {
      targetItem.url = url;
      targetItem.linkTitle = labelVal || url;
      saveState();
      renderAll();
      showToast('링크가 수정되었습니다.');
    } else {
      const offset = ((note?.scrapItems?.length || 0) * 20) % 160;
      const pos = pendingLinkInsertPos || { x: 70 + offset, y: 70 + offset };
      addScrapbookLink(url, labelVal, pos.x, pos.y);
      showToast('하이퍼링크 카드가 추가되었습니다.');
    }

    linkModal.classList.remove('show');
  });
}

if (document.getElementById('btnSbAddCode')) {
  document.getElementById('btnSbAddCode').addEventListener('click', () => {
    document.getElementById('sbMediaPanel').classList.remove('show');
    const offset = ((getActiveNote()?.scrapItems?.length || 0) * 20) % 160;
    addScrapbookCode(undefined, 70 + offset, 70 + offset);
    showToast('코드 조각이 추가되었습니다.');
  });
}


/* media.js — 이미지/카메라/오디오 불러오기, 기존 메모 삽입 */

const sbImageInput = document.getElementById('sbImageInput');
const sbCameraInput = document.getElementById('sbCameraInput');
const sbAudioInput = document.getElementById('sbAudioInput');
const cameraModal = document.getElementById('cameraModal');
const cameraVideo = document.getElementById('cameraPreviewVideo');
const memoPickModal = document.getElementById('memoPickModal');

function stopCameraStream() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(t => t.stop());
    cameraStream = null;
  }
  cameraVideo.srcObject = null;
}

document.getElementById('btnSbImgUpload').addEventListener('click', () => {
  document.getElementById('sbMediaPanel').classList.remove('show');
  sbImageInput.click();
});

document.getElementById('btnSbImgCamera').addEventListener('click', async () => {
  document.getElementById('sbMediaPanel').classList.remove('show');
  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
    try {
      cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      cameraVideo.srcObject = cameraStream;
      cameraModal.classList.add('show');
      return;
    } catch (err) {
      // 권한 거부 또는 웹캠 미지원 환경에서는 파일 입력으로 폴백
    }
  }
  sbCameraInput.click();
});

document.getElementById('closeCameraModal').addEventListener('click', () => {
  stopCameraStream();
  cameraModal.classList.remove('show');
});

document.getElementById('btnCameraFileFallback').addEventListener('click', () => {
  stopCameraStream();
  cameraModal.classList.remove('show');
  sbCameraInput.click();
});

document.getElementById('btnCameraCapture').addEventListener('click', () => {
  if (!cameraVideo.videoWidth) return;
  const capCanvas = document.createElement('canvas');
  capCanvas.width = cameraVideo.videoWidth;
  capCanvas.height = cameraVideo.videoHeight;
  capCanvas.getContext('2d').drawImage(cameraVideo, 0, 0);
  const dataUrl = capCanvas.toDataURL('image/png');
  stopCameraStream();
  cameraModal.classList.remove('show');
  addScrapbookImage(dataUrl);
  showToast('촬영된 이미지를 스크랩북에 추가했습니다.');
});

sbCameraInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => addScrapbookImage(ev.target.result);
  reader.readAsDataURL(file);
  sbCameraInput.value = '';
});

document.getElementById('btnSbAudioUpload').addEventListener('click', () => {
  document.getElementById('sbMediaPanel').classList.remove('show');
  const offset = ((getActiveNote()?.scrapItems?.length || 0) * 20) % 160;
  audioInsertPos = { x: 60 + offset, y: 60 + offset };
  sbAudioInput.click();
});

document.getElementById('btnSbAudioRecord').addEventListener('click', () => {
  document.getElementById('sbMediaPanel').classList.remove('show');
  const offset = ((getActiveNote()?.scrapItems?.length || 0) * 20) % 160;
  addScrapbookAudio('', '녹음 대기 중', 60 + offset, 60 + offset);
});

sbAudioInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    addScrapbookAudio(ev.target.result, file.name, audioInsertPos.x, audioInsertPos.y);
  };
  reader.readAsDataURL(file);
  sbAudioInput.value = '';
});

document.getElementById('btnSbAddMemo').addEventListener('click', () => {
  const listEl = document.getElementById('memoPickList');
  listEl.innerHTML = '';
  const candidates = state.notes.filter(n => !n.hidden && n.id !== state.activeNoteId);
  if (candidates.length === 0) {
    showToast('불러올 다른 메모가 없습니다.');
    return;
  }
  candidates.forEach(n => {
    const row = document.createElement('div');
    row.className = 'cat-manage-item';
    row.style.cursor = 'pointer';
    row.innerHTML = `
      <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:230px;">${escapeHtml(n.title)}</span>
      <span style="font-size:10px; color:#777;">${escapeHtml(n.category)}</span>
    `;
    row.addEventListener('click', () => {
      const offset = ((getActiveNote()?.scrapItems?.length || 0) * 22) % 160;
      const contentHtml = n.isScrapbook
        ? `<b>${escapeHtml(n.title)}</b><br>[스크랩북 메모]`
        : (n.htmlContent || escapeHtml(n.title));
      addScrapbookText(contentHtml, 50 + offset, 50 + offset, `MEMO · ${n.title}`);
      memoPickModal.classList.remove('show');
      showToast('메모 카드를 스크랩북에 추가했습니다.');
    });
    listEl.appendChild(row);
  });
  memoPickModal.classList.add('show');
});

document.getElementById('closeMemoPickModal').addEventListener('click', () => {
  memoPickModal.classList.remove('show');
});


/* events.js — 저장 버튼, 사이드바 토글, 입력·서식 이벤트, 단축키(F5 포함) */

document.getElementById('btnApplyTimestamp').addEventListener('click', () => {
  const note = getActiveNote();
  if (!note) return;
  if (!note.createdAt) {
    note.createdAt = deriveInitialCreatedAt(note);
  }
  el.noteTitleInput.value = note.createdAt;
  syncCurrentNoteFromUI();
  saveState();
  renderTabs();
  showToast('최초 작성 일시가 제목으로 적용되었습니다.');
});

function saveInternal() {
  const note = getActiveNote();
  if (!note) return;
  if (!el.noteTitleInput.value.trim()) {
    el.noteTitleInput.value = note.createdAt || getNowString();
  }
  syncCurrentNoteFromUI();
  note.updatedAt = getNowString();
  saveState(true);
  renderAll();
  showToast('내부 저장되었습니다.');
}

let savePressTimer = null;
let saveLongPressed = false;
let saveStartX = 0;
let saveStartY = 0;

const cancelSaveLongPress = () => {
  if (savePressTimer) {
    clearTimeout(savePressTimer);
    savePressTimer = null;
  }
};

el.btnSaveNote.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  saveLongPressed = false;
  saveStartX = e.clientX;
  saveStartY = e.clientY;
  cancelSaveLongPress();

  savePressTimer = setTimeout(() => {
    saveLongPressed = true;
    externalSaveMode = !externalSaveMode;
    updateSaveButtonLabel();
    showToast(externalSaveMode ? '외부 저장 버튼으로 변경되었습니다.' : '저장 버튼으로 변경되었습니다.');
  }, SAVE_LONG_PRESS_MS);
});

el.btnSaveNote.addEventListener('pointermove', (e) => {
  if (!savePressTimer) return;
  if (Math.abs(e.clientX - saveStartX) > 8 || Math.abs(e.clientY - saveStartY) > 8) {
    cancelSaveLongPress();
  }
});

el.btnSaveNote.addEventListener('pointerup', cancelSaveLongPress);
el.btnSaveNote.addEventListener('pointercancel', cancelSaveLongPress);
el.btnSaveNote.addEventListener('mouseleave', cancelSaveLongPress);

el.btnSaveNote.addEventListener('click', () => {
  if (saveLongPressed) {
    saveLongPressed = false;
    return;
  }
  if (externalSaveMode) {
    saveExternal();
  } else {
    saveInternal();
  }
});

document.getElementById('btnToggleSidebar').addEventListener('click', () => {
  if (selectionMode) exitSelectionMode();
  state.sidebarHidden = !state.sidebarHidden;
  applySidebarState();
  saveState(false);
});

el.noteTitleInput.addEventListener('input', () => {
  syncCurrentNoteFromUI();
  saveState(false);
  renderTabs();
});

el.noteCategorySelect.addEventListener('change', () => {
  syncCurrentNoteFromUI();
  saveState(false);
  renderCategories();
  renderTabs();
});

el.filterCategorySelect.addEventListener('change', () => {
  state.filterCategory = el.filterCategorySelect.value;
  renderTabs();
});

el.memoEditor.addEventListener('input', () => {
  syncCurrentNoteFromUI();
  saveState(false);
  renderTabs();
  updateStatsFromSelectionOrDoc();
});

['keyup', 'mouseup', 'selectionchange'].forEach(evt => {
  document.addEventListener(evt, () => {
    if (document.activeElement === el.memoEditor || el.memoEditor.contains(window.getSelection()?.anchorNode)) {
      updateStatsFromSelectionOrDoc();
    }
  });
});

document.querySelectorAll('.toolbar-row [data-cmd]').forEach(btn => {
  btn.addEventListener('mousedown', (e) => {
    e.preventDefault();
    document.execCommand(btn.dataset.cmd, false, btn.dataset.val || null);
    syncCurrentNoteFromUI();
    saveState(false);
  });
});

document.getElementById('fontSizeSelect').addEventListener('change', (e) => {
  document.execCommand('fontSize', false, e.target.value);
  syncCurrentNoteFromUI();
  saveState(false);
});

document.querySelectorAll('#textColorPanel [data-forecolor]').forEach(item => {
  item.addEventListener('mousedown', (e) => {
    e.preventDefault();
    document.execCommand('foreColor', false, item.dataset.forecolor);
    syncCurrentNoteFromUI();
    saveState(false);
  });
});

document.querySelectorAll('#bgColorPanel [data-hilitecolor]').forEach(item => {
  item.addEventListener('mousedown', (e) => {
    e.preventDefault();
    document.execCommand('hiliteColor', false, item.dataset.hilitecolor);
    syncCurrentNoteFromUI();
    saveState(false);
  });
});

el.btnToggleScrapbook.addEventListener('click', () => {
  const note = getActiveNote();
  if (!note) return;

  if (!note.isScrapbook) {
    syncCurrentNoteFromUI();
    note.isScrapbook = true;
    if (!Array.isArray(note.scrapItems)) note.scrapItems = [];
    if (!Array.isArray(note.scrapConnectors)) note.scrapConnectors = [];
    const plainText = el.memoEditor.innerText.trim();
    if (note.scrapItems.length === 0 && plainText.length > 0) {
      note.scrapItems.push({
        id: 'sb_' + Date.now(),
        type: 'text',
        x: 40,
        y: 40,
        w: 360,
        h: 180,
        html: note.htmlContent
      });
    }
    saveState(false);
    renderAll();
  } else {
    if (note.scrapItems && note.scrapItems.length > 0) {
      showToast('개체가 추가된 스크랩북은 일반 메모장으로 돌아갈 수 없습니다.');
      return;
    }
    setConnectMode(false);
    note.isScrapbook = false;
    saveState(false);
    renderAll();
  }
});

document.getElementById('btnSbAddText').addEventListener('click', () => {
  const offset = ((getActiveNote()?.scrapItems?.length || 0) * 20) % 160;
  addScrapbookText('새 텍스트 메모', 40 + offset, 40 + offset);
});

document.getElementById('btnSbAddDraw').addEventListener('click', () => {
  const offset = ((getActiveNote()?.scrapItems?.length || 0) * 20) % 160;
  addScrapbookDraw(50 + offset, 50 + offset);
});

document.getElementById('btnSbAddTable').addEventListener('click', () => {
  const offset = ((getActiveNote()?.scrapItems?.length || 0) * 20) % 160;
  addScrapbookTable(60 + offset, 60 + offset);
});

sbImageInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => addScrapbookImage(ev.target.result);
  reader.readAsDataURL(file);
  sbImageInput.value = '';
});

el.snapGridSelect.addEventListener('change', () => {
  const g = parseInt(el.snapGridSelect.value, 10);
  if (g > 1) {
    el.scrapbookCanvas.style.backgroundImage = 'radial-gradient(#dcdcdc 1px, transparent 1px)';
    el.scrapbookCanvas.style.backgroundSize = `${g}px ${g}px`;
  } else {
    el.scrapbookCanvas.style.backgroundImage = 'none';
  }
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'F5') {
    e.preventDefault();
    handleAppRefreshNotice();
    return;
  }
  if (e.key === 'Escape') {
    if (connectMode) {
      setConnectMode(false);
      return;
    }
    if (selectionMode) {
      exitSelectionMode();
      return;
    }
  }
  if ((e.key === 'Delete' || e.key === 'Backspace') && selectedConnectorId) {
    const activeTag = document.activeElement?.tagName;
    const isEditing = document.activeElement?.isContentEditable || activeTag === 'INPUT' || activeTag === 'TEXTAREA';
    if (!isEditing) {
      const note = getActiveNote();
      if (note && Array.isArray(note.scrapConnectors)) {
        note.scrapConnectors = note.scrapConnectors.filter(c => c.id !== selectedConnectorId);
        selectedConnectorId = null;
        saveState();
        renderScrapbookConnectors();
        showToast('선택된 연결선을 삭제했습니다.');
      }
    }
  }
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
    e.preventDefault();
    toggleFormToolbar();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    saveInternal();
  }
});


/* main.js — 시작 코드 (맨 마지막에 실행) */

updateNetworkStatus();
loadState();
renderAll();
showTopStatus(`새로고침됨 (${getNowString().split(' ')[1]})`);
