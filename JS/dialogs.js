/* dialogs.js — 찾기/바꾸기, 카테고리 관리, 임베드 입력 창 */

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
