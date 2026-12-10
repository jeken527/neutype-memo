/* scrapbook-cards.js — 스크랩북: 그림판 / 표 / 오디오 카드 내부 기능 */

/* 1) 흑백 그림판 카드 내부 UI & 드로잉 로직 */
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
  ctx.fillStyle = '#fdfdfd';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (item.dataUrl) {
    const img = new Image();
    img.onload = () => ctx.drawImage(img, 0, 0);
    img.src = item.dataUrl;
  }

  clearBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    ctx.fillStyle = '#fdfdfd';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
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

/* 2) 표(Table) 카드 내부 UI & 행/열 편집 로직 */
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

/* 3) 음원 / 녹음 플레이어 카드 내부 UI & MediaRecorder 로직 */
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
