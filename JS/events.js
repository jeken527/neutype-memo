/* events.js — 저장 버튼, 사이드바 토글, 입력·서식 이벤트, 단축키 */

/* 일시적용 버튼: 메모가 가장 처음 작성됐을 때의 시각(createdAt)으로 제목 입력 */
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

/* 저장 버튼: 클릭 시 내부 저장, 1.5초 꾹 누르면 '외부 저장'으로 전환 */
function saveInternal() {
  const note = getActiveNote();
  if (!note) return;
  if (!el.noteTitleInput.value.trim()) {
    el.noteTitleInput.value = note.createdAt || getNowString();
  }
  syncCurrentNoteFromUI();
  note.updatedAt = getNowString();
  saveState();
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

/* 사이드 메뉴 슬라이드 토글 버튼 */
document.getElementById('btnToggleSidebar').addEventListener('click', () => {
  if (selectionMode) exitSelectionMode();
  state.sidebarHidden = !state.sidebarHidden;
  applySidebarState();
  saveState(false);
});

el.noteTitleInput.addEventListener('input', () => {
  syncCurrentNoteFromUI();
  saveState();
  renderTabs();
});

el.noteCategorySelect.addEventListener('change', () => {
  syncCurrentNoteFromUI();
  saveState();
  renderCategories();
  renderTabs();
});

el.filterCategorySelect.addEventListener('change', () => {
  state.filterCategory = el.filterCategorySelect.value;
  renderTabs();
});

el.memoEditor.addEventListener('input', () => {
  syncCurrentNoteFromUI();
  saveState();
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
    saveState();
  });
});

document.getElementById('fontSizeSelect').addEventListener('change', (e) => {
  document.execCommand('fontSize', false, e.target.value);
  syncCurrentNoteFromUI();
  saveState();
});

document.querySelectorAll('#textColorPanel [data-forecolor]').forEach(item => {
  item.addEventListener('mousedown', (e) => {
    e.preventDefault();
    document.execCommand('foreColor', false, item.dataset.forecolor);
    syncCurrentNoteFromUI();
    saveState();
  });
});

document.querySelectorAll('#bgColorPanel [data-hilitecolor]').forEach(item => {
  item.addEventListener('mousedown', (e) => {
    e.preventDefault();
    document.execCommand('hiliteColor', false, item.dataset.hilitecolor);
    syncCurrentNoteFromUI();
    saveState();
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
    saveState();
    renderAll();
  } else {
    if (note.scrapItems && note.scrapItems.length > 0) {
      showToast('개체가 추가된 스크랩북은 일반 메모장으로 돌아갈 수 없습니다.');
      return;
    }
    setConnectMode(false);
    note.isScrapbook = false;
    saveState();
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
