# 미해결 이슈 정리

> 작성일: 2026-06-17
> 이어서 디버깅할 때 이 문서부터 읽으면 된다.

## 이슈 #1 — `/tfjs-handpose` 손 랜드마크 추론이 NaN / 손 미검출

### 증상
- `/tfjs-handpose` 페이지에서 손을 비춰도 **점·선 스켈레톤이 그려지지 않음**.
- 사이드 패널 "모델 원본 출력"의 **검출 신뢰도가 `—`(NaN)** 로 표시됨.
- "인식된 제스처"도 인식되지 않음.
- 참고: `/media-pipe` 페이지(MediaPipe Tasks Vision)는 **정상 동작**한다. 이 이슈는 TF.js 페이지에만 해당.

### 근본 원인 (확인됨)
`@tensorflow-models/hand-pose-detection` 내부 동작을 확인한 결과:
- 손 영역 검출기(detector)는 손을 찾음.
- 그러나 **landmark 모델 추론 결과 텐서가 통째로 NaN**.
- 라이브러리는 `handScore < 임계값`이면 손을 버리는데, `NaN < 임계값`은 항상 `false`라서
  NaN 좌표/점수를 가진 손이 그대로 반환됨 → 신뢰도 NaN, 좌표 NaN → 스켈레톤 안 그려짐.
- 관련 코드: `node_modules/@tensorflow-models/hand-pose-detection/dist/tfjs/detector.js` 의
  `handFlagTensor.data()[0]` (handScore) 부분.

### 시도한 것들 (시간순)
| # | 설정 | 결과 |
|---|------|------|
| 1 | WebGL + `full` 모델 | 손 검출됨(handedness=Right, 21개) 但 score=NaN, 좌표 NaN |
| 2 | WebGL float32 강제 (`WEBGL_FORCE_F16_TEXTURES=false`, `WEBGL_RENDER_FLOAT32_ENABLED=true`), 모듈 로드 시점에 설정 | 변화 없음, 여전히 NaN |
| 3 | model.json의 BOM 제거 (`-OutFile`로 재다운로드) | 원인 아님 (fetch `.json()`이 BOM 자동 처리). 여전히 NaN |
| 4 | WASM 백엔드 (`@tensorflow/tfjs-backend-wasm`, 로컬 `/tfjs-wasm/`) | 추론 오류는 없으나 **손 자체를 검출 못 함** ("손이 감지되지 않음") |
| 5 | **WebGL + `lite` 모델** (현재 상태) | **사용자 검증 미완료** — 마지막으로 테스트 요청한 상태에서 중단됨 |

### 확인된 사실
- **모델 가중치 파일은 정상**. (검증 스크립트에서 크기가 2배 차이나 보였던 건 float16 양자화 때문이고
  파일 손상이 아님.)
- 가중치/BOM/플래그 문제는 모두 배제됨. 원인은 **백엔드의 landmark 모델 추론 단계**에 있음.

### 현재 코드 상태 (리포지토리에 반영됨)
`features/tfjs-handpose/useHandPoseDetector.ts`:
- 백엔드: **WebGL** (`@tensorflow/tfjs-backend-webgl`)
- 런타임: `tfjs`, 모델: **`lite`**
- 모델 경로: `/tfjs/detector-lite/model.json`, `/tfjs/landmark-lite/model.json`
- float32 강제 플래그: 모듈 로드 시점에 설정
- `estimateHands`를 try/catch로 감싸 추론 오류를 **상태바("추론 오류: ...")에 노출**

> `public/tfjs/`에는 full/lite 모델이 모두 들어 있고, `public/tfjs-wasm/`에는 WASM 백엔드 파일이 있다.
> 백엔드/모델을 바꿔가며 바로 테스트할 수 있다.

### 다음에 시도할 것 (우선순위 순)

1. **먼저 현재 상태(WebGL + lite) 검증**
   - 브라우저 강력 새로고침(Ctrl+Shift+R) 후 손을 비춰서
     "검출 신뢰도"가 실제 % 값으로 나오는지, 스켈레톤이 그려지는지 확인.

2. **lite도 NaN이면 → MediaPipe 솔루션 방식으로 재구성 (가장 권장)**
   - `/media-pipe`에서 이미 검증된 `@mediapipe/tasks-vision`의 **`HandLandmarker`** 를 사용해
     `/tfjs-handpose`를 다시 구현.
   - 21개 랜드마크를 동일하게 제공하므로 `lib/gestures`의 `detectBasicGesture()`를 그대로 재사용 가능.
   - 완전 오프라인 가능(이미 `public/mediapipe/wasm` 보유). TF.js 런타임의 NaN 문제를 우회.
   - 단, "TF.js 모델 비교"라는 원래 목적과는 달라짐 → 페이지 명칭/목적 재정의 필요.

3. **TF.js를 유지하려면 → `mediapipe` 런타임 시도**
   - `hand-pose-detection`의 `runtime: "mediapipe"` 사용 (내부적으로 검증된 MediaPipe 솔루션 사용).
   - 주의: 번들 에러 회피용으로 `@mediapipe/hands`를 **스텁 처리**(`stubs/mediapipe-hands.ts`, `next.config.ts`의 `resolveAlias`)해 둔 상태라, 이 경로를 쓰려면 스텁을 제거하고 실제 패키지를 정상 로드하도록 되돌려야 함. `locateFile`로 에셋을 로컬에서 로드하도록 설정 필요.

4. **WASM 검출 실패(#4)를 파고들 경우**
   - `estimateHands` 호출 전후로 `hands.length` 로깅.
   - WASM 스레드/SIMD 버전 사용 시 COOP/COEP 헤더(`Cross-Origin-Opener-Policy`,
     `Cross-Origin-Embedder-Policy`)가 필요할 수 있음 → `next.config.ts` headers 설정 검토.

### 디버깅에 이미 마련된 것
- 상태바에 추론 오류가 표시됨(try/catch).
- 사이드 패널에 손 방향/검출 신뢰도/랜드마크 수가 표시되어 NaN 여부를 즉시 확인 가능.

### 환경
- Windows 11, Node v24, Next.js 15.5 (Pages Router, Turbopack)
- 개발 서버: `npm run dev` (포트 3000, 사용 중이면 3001 등으로 자동 변경)
- 모델 파일은 `public/`에 커밋되어 있어 clone 후 바로 동작
