/* menu.js — 플로팅 버튼 메뉴, 드롭다운/팝오버, 외부 저장, 줄바꿈 */

/* 좌측 하단 플로팅 버튼 & 세로 메뉴 이벤트 */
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

/* Popover & Dropdown 초기화 */
function setupToolbarDropdown(btnId, panelId) {
  const btn = document.getElementById(btnId);
  const panel = document.getElementById(panelId);
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = panel.classList.contains('show');
    if (!panel.closest('.more-popover-card')) {
      document.querySelectorAll('.dropdown-panel, .more-popover-card').forEach(p => p.classList.remove('show'));
    } else {
      panel.closest('.more-popover-card').querySelectorAll('.dropdown-panel').forEach(p => p.classList.remove('show'));
    }
    if (!isOpen) panel.classList.add('show');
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
  document.querySelectorAll('.dropdown-panel, .more-popover-card').forEach(p => p.classList.remove('show'));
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

document.getElementById('btnStatusRefresh').addEventListener('click', () => {
  syncCurrentNoteFromUI();
  saveState();
  renderAll();
  showToast('새로고침 완료');
});

document.getElementById('editWordWrap').addEventListener('click', () => {
  state.wordWrap = !state.wordWrap;
  el.memoEditor.classList.toggle('nowrap', !state.wordWrap);
  updateWrapButton();
  saveState(false);
});
