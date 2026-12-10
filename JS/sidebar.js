/* sidebar.js — 왼쪽 사이드바: 카테고리 필터, 메모 카드 목록, 선택 모드 */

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
  renderTabs();
}

function renderCategories() {
  const prevFilter = state.filterCategory;
  const visibleCount = state.notes.filter(n => !n.hidden).length;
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

  if (filtered.length === 0) {
    const emptyBox = document.createElement('div');
    emptyBox.style.padding = '18px 12px';
    emptyBox.style.fontSize = '11px';
    emptyBox.style.color = '#888888';
    emptyBox.style.textAlign = 'center';
    emptyBox.textContent = q ? `"${state.searchQuery}" 검색 결과가 없습니다.` : '표시할 메모가 없습니다.';
    el.noteTabList.appendChild(emptyBox);
    el.statusCount.textContent = state.notes.filter(n => !n.hidden).length;
    return;
  }

  filtered.forEach(note => {
    const tab = document.createElement('div');
    const isCardSelected = selectionMode && selectedCardIds.has(note.id);
    tab.className =
      'note-tab' +
      (!selectionMode && note.id === state.activeNoteId ? ' active' : '') +
      (isCardSelected ? ' selected-card' : '') +
      (note.hidden ? ' hidden-note-badge' : '');

    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = note.htmlContent || '';
    const plain = note.isScrapbook
      ? `[스크랩북 개체 ${(note.scrapItems || []).length}개]`
      : (tempDiv.innerText.trim().split('\n')[0] || '내용 없음');

    const isBookmarked = Boolean(note.bookmarked);

    /* 메모 카드 2번째 줄 카테고리 표기에 북마크 텍스트 제외 (아이콘으로 이미 표시됨) */
    tab.innerHTML = `
      <div class="note-tab-row1">
        <div class="note-tab-title">${escapeHtml(note.title)}</div>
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

  el.statusCount.textContent = state.notes.filter(n => !n.hidden).length;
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
