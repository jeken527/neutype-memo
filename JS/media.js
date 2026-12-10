/* media.js — 이미지/카메라/오디오 불러오기, 기존 메모 삽입 */

/* 스크랩북 미디어 / 카메라 / 기존 메모 삽입 연결 */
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
