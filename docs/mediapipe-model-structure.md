# MediaPipe 모델 구조

## .task 파일이란?

`.task` 파일은 **ZIP 컨테이너**다. 확장자만 다를 뿐 내부는 일반 ZIP 구조이며,
하나의 추론 파이프라인에 필요한 모델들을 묶어서 배포하는 형식이다.

```
gesture_recognizer.task  (ZIP)
├── hand_landmarker.task          → 7.8MB  손 랜드마크 검출 모델
│   └── (내부도 ZIP)
│       └── ...
└── hand_gesture_recognizer.task  → 554KB  제스처 분류 모델
```

제스처 인식 하나에 모델이 2개인 이유:

1. **hand_landmarker** — 카메라 프레임에서 손의 21개 랜드마크(관절) 좌표를 추출
2. **hand_gesture_recognizer** — 추출된 랜드마크를 보고 제스처 카테고리를 분류

두 모델이 내부적으로 파이프라인으로 연결되어 순서대로 실행된다.

## .task vs .tflite

| 항목 | `.tflite` | `.task` |
|------|-----------|---------|
| 형식 | FlatBuffer 단일 파일 | ZIP으로 묶인 패키지 |
| 내용 | 모델 1개 | 모델 1개 이상 + 파이프라인 설정 |
| 사용 방식 | TFLite 인터프리터로 직접 로드 | MediaPipe Tasks API로 로드 |
| 등장 시기 | 기존 방식 | MediaPipe Tasks (2022년 이후) |

`.task` 내부의 실제 모델 파일은 `.tflite` 포맷이다.
즉, `.task`는 `.tflite`를 ZIP으로 묶고 파이프라인 설정을 추가한 상위 래퍼다.

## WASM 런타임

MediaPipe Tasks가 브라우저에서 동작할 수 있는 이유는 WebAssembly(WASM) 런타임 덕분이다.

```
node_modules/@mediapipe/tasks-vision/wasm/
├── vision_wasm_internal.js        ← SIMD 지원 환경용 로더
├── vision_wasm_internal.wasm      ← SIMD 지원 환경용 바이너리 (~11MB)
├── vision_wasm_module_internal.js ← ES Module 환경용 로더
├── vision_wasm_module_internal.wasm
├── vision_wasm_nosimd_internal.js ← SIMD 미지원 폴백용 로더
└── vision_wasm_nosimd_internal.wasm (~10MB)
```

런타임이 브라우저 환경을 감지해 자동으로 적합한 `.wasm` 파일을 선택한다.

## 오프라인 사용을 위한 로컬 배치

외부 CDN/Google Storage 의존성 없이 동작하도록 파일을 `public/`에 배치했다.

```
public/mediapipe/
├── wasm/                        ← node_modules에서 복사
│   ├── vision_wasm_internal.js
│   ├── vision_wasm_internal.wasm
│   ├── vision_wasm_module_internal.js
│   ├── vision_wasm_module_internal.wasm
│   ├── vision_wasm_nosimd_internal.js
│   └── vision_wasm_nosimd_internal.wasm
└── models/
    └── gesture_recognizer.task  ← Google Storage에서 다운로드 (8MB)
```

코드에서의 경로 참조:

```typescript
// 변경 전 (외부 CDN)
FilesetResolver.forVisionTasks(
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
)
modelAssetPath: "https://storage.googleapis.com/mediapipe-models/.../gesture_recognizer.task"

// 변경 후 (로컬)
FilesetResolver.forVisionTasks("/mediapipe/wasm")
modelAssetPath: "/mediapipe/models/gesture_recognizer.task"
```
