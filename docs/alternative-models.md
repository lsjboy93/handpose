# 대체 모델 후보 목록

MediaPipe 외에 사용할 수 있는 제스처/포즈 인식 모델 후보 정리.

## 선정 기준

1. **오프라인 동작** — 모델 가중치를 로컬에 두고 인터넷 없이 브라우저에서 추론 가능
2. **상업적 사용 가능** — 라이선스가 기업/상용 제품 사용을 허용 (Apache 2.0 / MIT 등)

## 후보 비교

| 모델/라이브러리 | 종류 | 출력 | 라이선스 | 오프라인 | 비고 |
|---|---|---|---|---|---|
| **TensorFlow.js hand-pose-detection** ✅구현됨 | 손 랜드마크 | 손 21개 키포인트 (3D) | Apache 2.0 | O | `/tfjs-handpose`. MediaPipe와 가장 유사한 대안. `tfjs` 런타임 + 로컬 모델 호스팅 |
| **Fingerpose (+ TFJS handpose)** | 손 제스처 분류 | 제스처명 | Apache 2.0 | O | 손 랜드마크 위에 제스처 규칙을 얹는 방식. 현재 우리 `detection.ts`와 개념 동일 |
| **ONNX Runtime Web + ONNX 모델** | 범용 추론 엔진 | 모델에 따라 다름 | Apache 2.0 (런타임) | O | IndexedDB 캐싱 후 완전 오프라인. 직접 학습한 커스텀 제스처 모델도 구동 가능 |
| **Teachable Machine (TFJS export)** | 커스텀 분류 | 직접 정의한 클래스 | Apache 2.0 (라이브러리) | O | 코드 없이 직접 제스처를 학습해 TFJS 모델로 내보내 로컬 구동 |
| **TensorFlow.js MoveNet** | 전신 포즈 | 신체 17개 키포인트 | Apache 2.0 | O | 손이 아닌 **전신 동작** 인식용. 모달리티가 다름 |
| **TensorFlow.js BlazePose** | 전신 포즈 (3D) | 신체 33개 키포인트 (3D) | Apache 2.0 | O | 전신 3D 포즈. 손 제스처와는 별개 용도 |
| **Handtrack.js** | 손 검출 | 손 바운딩 박스만 | MIT | O | 랜드마크/제스처 없음. 손 위치 추적만 가능 — 기능 한정적 |

## 분류별 요약

### A. 손 제스처 (MediaPipe와 직접 대체 관계)
- **TensorFlow.js hand-pose-detection** — 가장 직접적인 대안. 손 21개 랜드마크를 동일하게 제공하므로
  우리 `detectGesture()` 로직을 거의 그대로 재사용 가능.
- **Fingerpose** — 별도 "모델"이라기보다 제스처 분류 규칙 라이브러리. 비교/참고용.

### B. 커스텀 학습 기반
- **ONNX Runtime Web** — 직접 학습/변환한 모델을 구동하는 엔진. 회사 고유 제스처를
  학습시켜 적용할 때 유리. 유연성 최고, 초기 셋업 비용 있음.
- **Teachable Machine** — ML 지식 없이 브라우저에서 제스처를 학습해 TFJS 모델로 내보내기.
  빠른 프로토타이핑에 적합.

### C. 전신 포즈 (다른 모달리티)
- **MoveNet / BlazePose** — 손이 아닌 몸 전체 자세 인식. "손동작"이 아니라
  "전신 제스처/자세"가 필요할 때 고려.

## 라이선스 메모

- Apache 2.0 / MIT 모두 상업적 사용·수정·재배포 허용. 저작권/라이선스 고지만 유지하면 됨.
- TensorFlow.js 및 공식 모델(`tfjs-models`)은 Apache 2.0.
- ONNX Runtime은 Apache 2.0. 단, **구동하는 개별 ONNX 모델의 라이선스는 별도 확인 필요**.
- Teachable Machine으로 직접 학습한 모델의 가중치는 사용자 소유.

## 권장 다음 단계 (참고)

- **MediaPipe와 가장 비슷한 비교군**을 원하면 → TensorFlow.js hand-pose-detection
- **회사 고유 제스처를 직접 학습**하고 싶으면 → Teachable Machine 또는 ONNX Runtime Web
- **전신 동작**으로 확장하고 싶으면 → MoveNet / BlazePose

> 페이지 라우팅 구조상 새 모델은 `/{model-name}` 경로(예: `/tfjs-handpose`)로 추가하고,
> 판정 로직은 기존 `lib/gestures/detectGesture()`를 재사용하는 방향을 권장.

## 출처

- [@tensorflow-models/hand-pose-detection (npm)](https://www.npmjs.com/package/@tensorflow-models/hand-pose-detection)
- [tfjs-models/pose-detection (GitHub)](https://github.com/tensorflow/tfjs-models/tree/master/pose-detection)
- [fingerpose (GitHub)](https://github.com/andypotato/fingerpose)
- [onnxruntime-web (npm)](https://www.npmjs.com/package/onnxruntime-web)
- [hand-gesture-recognition-using-onnx (GitHub)](https://github.com/PINTO0309/hand-gesture-recognition-using-onnx)
- [handtrack.js LICENSE (MIT)](https://github.com/victordibia/handtrack.js/blob/master/LICENSE)
