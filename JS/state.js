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
  sidebarHidden: false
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
  netStatusIcon: document.getElementById('netStatusIcon'),
  formatToolbar: document.getElementById('formatToolbar'),
  btnMenuForm: document.getElementById('btnMenuForm'),
  btnFabToggle: document.getElementById('btnFabToggle'),
  verticalMenuPopup: document.getElementById('verticalMenuPopup'),
  menuSearchInput: document.getElementById('menuSearchInput'),
  cardSelectionBar: document.getElementById('cardSelectionBar'),
  btnSelDelete: document.getElementById('btnSelDelete'),
  btnSelHide: document.getElementById('btnSelHide'),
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
  statusCount: document.getElementById('statusCount'),
  statusLine: document.getElementById('statusLine'),
  statusCol: document.getElementById('statusCol'),
  statusCharsNoSpace: document.getElementById('statusCharsNoSpace'),
  statusCharsWithSpace: document.getElementById('statusCharsWithSpace'),
  statusSavedTime: document.getElementById('statusSavedTime'),
  toastMsg: document.getElementById('toastMsg'),
  sbContextMenu: document.getElementById('sbContextMenu')
};
