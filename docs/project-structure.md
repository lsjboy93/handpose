# 프로젝트 구조

## 기술 스택

- **Framework**: Next.js 15 (Pages Router)
- **Language**: TypeScript 5
- **Styling**: Tailwind CSS 4
- **모델 1**: MediaPipe Tasks Vision 0.10.x (`/media-pipe`)
- **모델 2**: TensorFlow.js hand-pose-detection (MediaPipeHands, tfjs 런타임) (`/tfjs-handpose`)

## 폴더 구조

```
/
├── docs/                          # 프로젝트 문서
│
├── lib/
│   └── gestures/                  # 통합 제스처 정의 및 판정 로직 (모델 공용)
│       ├── types.ts               # Gesture/BasicGesture 타입, 메타데이터, 매핑
│       ├── detection.ts           # 제스처 판정 로직 (detectGesture, detectBasicGesture)
│       └── index.ts
│
├── features/                      # 페이지가 아닌 모델별 훅/컴포넌트
│   ├── media-pipe/
│   │   ├── useGestureRecognizer.ts  # MediaPipe 모델 로드 & 인식 루프
│   │   ├── GestureDisplay.tsx       # 인식된 단일 제스처 표시
│   │   └── ScoreBars.tsx            # 전체 카테고리 신뢰도 막대
│   └── tfjs-handpose/
│       └── useHandPoseDetector.ts   # TF.js 모델 로드 & 인식 루프
│
├── pages/                         # 라우트 (페이지 컴포넌트만)
│   ├── _app.tsx
│   ├── _document.tsx
│   ├── index.tsx                  # 홈 (/)
│   ├── media-pipe/index.tsx       # MediaPipe 페이지 (/media-pipe)
│   └── tfjs-handpose/index.tsx    # TF.js 페이지 (/tfjs-handpose)
│
├── stubs/
│   └── mediapipe-hands.ts         # 미사용 mediapipe 런타임 import 대체 스텁
│
├── public/
│   ├── mediapipe/                 # MediaPipe 오프라인 에셋
│   │   ├── wasm/                  # WebAssembly 런타임
│   │   └── models/gesture_recognizer.task
│   └── tfjs/                      # TF.js 오프라인 모델 (model.json + 가중치 샤드)
│       ├── detector/
│       └── landmark/
│
└── styles/globals.css
```

> `pages/` 아래에는 페이지 컴포넌트만 둔다. Pages Router는 `pages/` 내 모든 파일을
> 라우트로 취급하므로, 훅·컴포넌트는 `features/`로 분리했다.

## 설계 원칙

### 통합 제스처 판정

매 프레임 **MediaPipe 4개 + 기본 4개 = 총 8개** 제스처 중 **정확히 하나**(또는 없음)로만
판정한다. 두 종류를 별도로 표시하지 않고 하나의 결과로 통합한다.

`lib/gestures/detection.ts`의 `detectGesture()`가 다음 우선순위로 판정한다.

1. **Freeze Screen** — MediaPipe가 `Victory`로 분류한 경우
2. **Mute Screen** — 코 가리기 휴리스틱 통과 시
3. **Previous / Next Page** — 엄지 수평 방향 검출 시
4. **폴백** — 위에 해당 없으면 MediaPipe 4개 카테고리로 매핑

> 기본 제스처(커스텀 판정)를 MediaPipe 분류보다 먼저 검사하는 이유:
> 옆으로 뻗은 엄지를 MediaPipe가 `Thumb_Up`으로 오분류할 수 있으므로
> 방향 기반 기본 제스처를 먼저 확정해야 한다.

새 모델 페이지를 추가할 때 `lib/gestures`의 `detectGesture()`를 그대로 재사용하면 된다.

## 제스처 목록

| 제스처 | 출처 | 검출 방법 |
|--------|------|-----------|
| 🖐️ Open Palm | MediaPipe | 모델 분류 |
| ✊ Closed Fist | MediaPipe | 모델 분류 |
| 👍 Thumb Up | MediaPipe | 모델 분류 |
| 👎 Thumb Down | MediaPipe | 모델 분류 |
| 👈 Previous Page | 기본 | 주먹 + 엄지 끝 x < 손목 x (왼쪽) |
| 👉 Next Page | 기본 | 주먹 + 엄지 끝 x > 손목 x (오른쪽) |
| ✌️ Freeze Screen | 기본 | GestureRecognizer `Victory` 카테고리 |
| 🤫 Mute Screen | 기본 | 검지만 펴짐 + 손가락 끝이 화면 중앙 상단 (코 위치 휴리스틱) |

> Mute Screen은 손 랜드마크만으로 코 위치를 추정하는 방식이라 정밀도에 한계가 있다.
> 정확도를 높이려면 MediaPipe Face Landmarker를 함께 사용해야 한다.

> 좌우 반전: 화면을 거울처럼 보여주기 위해 비디오/캔버스를 CSS로 좌우 반전하고,
> 방향 판정이 화면 기준과 일치하도록 랜드마크 x좌표도 `1 - x`로 반전한 뒤 판정한다.

## 개발 서버 실행

```bash
npm run dev
# http://localhost:3000/media-pipe
```
