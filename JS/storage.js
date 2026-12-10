/* storage.js — 저장/불러오기, 샘플 메모, 검색용 텍스트 */

function saveState(updateStatus = true) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    if (updateStatus) {
      el.statusSavedTime.textContent = `저장됨 (${getNowString().split(' ')[1]})`;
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
      createdAt: now,
      updatedAt: now
    }
  ];
  state.activeNoteId = state.notes[0].id;
}

function getActiveNote() {
  return state.notes.find(n => n.id === state.activeNoteId);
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
      return '';
    }).join(' ');
  const bmLabel = note.bookmarked ? BOOKMARK_CAT : '';
  return `${note.title || ''} ${note.category || ''} ${bmLabel} ${memoText} ${scrapText}`.toLowerCase();
}
