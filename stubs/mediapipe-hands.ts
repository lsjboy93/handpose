// @mediapipe/hands 스텁.
// @tensorflow-models/hand-pose-detection의 ESM 빌드가 'mediapipe' 런타임용으로
// `import { Hands } from "@mediapipe/hands"`를 정적 import 하는데,
// 이 프로젝트는 'tfjs' 런타임만 사용하므로 실제 패키지가 필요 없다.
// UMD 패키지라 ESM named export 해석이 실패하는 문제를 피하기 위해 빈 클래스로 대체한다.
export class Hands {}
