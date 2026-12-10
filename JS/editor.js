/* editor.js — 메모 작성란: 렌더링, 통계, 서식 버튼(제목/말머리/들여쓰기) */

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
const selEl = () => { const n = window.getSelection().anchorNode; return n && (n.nodeType === 1 ? n : n.parentElement); };
const currentLi = () => { const li = selEl()?.closest('li'); return li && ed.contains(li) ? li : null; };
const inHeading = () => exec_q('formatBlock') === 'h2';
const exec_q = (cmd) => String(document.queryCommandValue(cmd)).toLowerCase();

document.getElementById('btnHeading').addEventListener('mousedown', (e) => {
  e.preventDefault();
  ed.focus();
  exec('formatBlock', inHeading() ? 'div' : 'H2');
  afterEdit();
});

document.getElementById('btnClearFormat').addEventListener('mousedown', (e) => {
  e.preventDefault();
  ed.focus();
  if (inHeading()) exec('formatBlock', 'div');
  exec('removeFormat');
  afterEdit();
});

function applyList(kind) {
  ed.focus();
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
  ed.focus();
  const sel = window.getSelection();
  if (!sel.rangeCount) return;
  if (!currentLi() && !selEl()?.closest('blockquote')) {
    if (selEl() === ed) exec('formatBlock', 'div');
    const range = sel.getRangeAt(0);
    const blocks = [...ed.querySelectorAll('div, p, h2')]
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
