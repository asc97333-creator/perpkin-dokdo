# Perpkin Spice 시즌 · DOKDO

[perpkin.rise.trade](https://perpkin.rise.trade/)의 캠페인 기능을 그대로 두고, [DOKDODAO](https://www.dokdodao.io/)의 다크 네이비 · 시안 카드 스타일로 다시 만든 정적 페이지입니다. 화면에 보이는 문구는 한국어입니다.

## 실행

저장소 루트에서 정적 서버를 띄운 뒤 브라우저로 엽니다. `file://`로 열면 데이터 요청이 막힐 수 있습니다.

```bash
python3 -m http.server 5173
```

http://localhost:5173

## 데이터

거래량과 조각 시각은 `https://perpkin.rise.trade/data.json`, 지갑 결과는 `https://perpkin.rise.trade/assets/draw/checker.json`을 5분마다 가져옵니다. 두 파일 모두 `Access-Control-Allow-Origin: *`라서 이 정적 페이지에서 바로 읽을 수 있습니다.

요청이 실패하면 `data/fallback-data.json`, `data/checker.json`에 넣어 둔 사본을 씁니다. 그 경우 업데이트 문구 끝에 `저장된 수치`가 붙습니다.

시즌 상태(시작 전 / 진행 중 / 종료 / 지급 완료)는 데이터의 `start_at`, `end_at`과 브라우저 시계로 정합니다. `state`가 `served`일 때만 데이터 값을 그대로 씁니다. 2026-12-10 기준으로는 종료 상태입니다.

로컬에서 다른 JSON을 보려면 `http://localhost:5173/?data=data/fallback-data.json`처럼 같은 출처의 `.json` 경로만 허용됩니다.

원본의 픽셀 파이 사진, 캐릭터, 추첨 영상은 DOKDO 톤의 파이 일러스트와 직접 만든 추첨 애니메이션으로 바꿨습니다. 스핀, 당첨자로 건너뛰기, 닫기 동작은 같습니다. 레시피와 조각 기록은 원본 HTML에 있지만 화면에서는 숨겨져 있습니다. 여기서는 그 내용을 보여 줍니다.

## 구성

- `index.html` 페이지
- `css/styles.css` DOKDO 톤의 스타일
- `js/app.js` 시즌, 파이, 진행 바, 조각 기록, 5분 새로고침
- `js/draw.js` 처음 열리는 추첨 오버레이
- `js/checker.js` 지갑 주소 검색
- `data/` 라이브 요청이 실패할 때의 사본
