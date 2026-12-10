# neutype-memo

뉴모피즘 스타일의 개인용 웹 메모장 (SOFT MEMO).

## 구조

```
index.html              화면 구조(HTML)
css/style.css           디자인 스타일
js/                     기능 (아래 순서대로 불러옴 — 순서를 바꾸면 오류가 납니다)
  state.js              앱 설정값, 전역 상태(state), 화면 요소 참조(el)
  utils.js              공용 도구 (날짜, 토스트, 네트워크 상태 등)
  storage.js            저장/불러오기, 샘플 메모
  sidebar.js            왼쪽 사이드바 (카테고리 필터, 메모 카드, 선택 모드)
  editor.js             메모 작성란, 서식 버튼
  scrapbook-core.js     스크랩북: 연결선, 카드 목록
  scrapbook-cards.js    스크랩북: 그림판 / 표 / 오디오 카드
  scrapbook-tools.js    스크랩북: 이동·크기조절, 카드 추가, 우클릭 메뉴
  menu.js               플로팅 메뉴, 드롭다운, 외부 저장
  dialogs.js            찾기/바꾸기, 카테고리 관리, 임베드 창
  media.js              이미지/카메라/오디오, 기존 메모 삽입
  events.js             저장 버튼, 입력·서식 이벤트, 단축키
  main.js               시작 코드 (맨 마지막)
```

## 실행

`index.html`을 브라우저에서 열면 바로 실행됩니다.
