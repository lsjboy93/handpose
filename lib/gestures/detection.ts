import type { NormalizedLandmark } from "@mediapipe/tasks-vision";
import type { Gesture, BasicGesture } from "./types";
import { MEDIAPIPE_CATEGORY_MAP } from "./types";

// MediaPipe Hand 랜드마크 인덱스
// 0: Wrist
// 1-4: Thumb CMC, MCP, IP, Tip
// 5-8: Index MCP, PIP, DIP, Tip
// 9-12: Middle MCP, PIP, DIP, Tip
// 13-16: Ring MCP, PIP, DIP, Tip
// 17-20: Pinky MCP, PIP, DIP, Tip

// 3D 거리 (z=깊이 포함). 손 방향에 따른 투영 단축의 영향을 줄이기 위해 z도 사용
function dist3d(a: NormalizedLandmark, b: NormalizedLandmark) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

// 각 손가락의 [MCP, PIP, DIP, TIP] 랜드마크 인덱스
const FINGER_JOINTS = {
  index: [5, 6, 7, 8],
  middle: [9, 10, 11, 12],
  ring: [13, 14, 15, 16],
  pinky: [17, 18, 19, 20],
} as const;

type FingerName = keyof typeof FINGER_JOINTS;

// 손가락이 곧게 펴진 정도 (0~1, 1에 가까울수록 곧음)
// MCP→TIP 직선거리(chord)를 마디별 경로 길이 합(path)으로 나눈 값.
// 곧게 펴면 chord ≈ path → 1에 가깝고, 접으면 chord가 짧아져 작아진다.
// 분자·분모가 투영 단축에 비슷하게 영향받으므로 손바닥/손등/옆날 어느 방향이든 강건하다.
function fingerStraightness(lm: NormalizedLandmark[], finger: FingerName): number {
  const [mcp, pip, dip, tip] = FINGER_JOINTS[finger];
  const chord = dist3d(lm[mcp], lm[tip]);
  const path =
    dist3d(lm[mcp], lm[pip]) + dist3d(lm[pip], lm[dip]) + dist3d(lm[dip], lm[tip]);
  if (path === 0) return 0;
  return chord / path;
}

function isFingerExtended(lm: NormalizedLandmark[], finger: FingerName): boolean {
  return fingerStraightness(lm, finger) > 0.85;
}

function isFingerCurled(lm: NormalizedLandmark[], finger: FingerName): boolean {
  return fingerStraightness(lm, finger) < 0.8;
}

// 비엄지 4손가락이 모두 접혀 있는지 확인 (주먹 판정)
function areFingersCurled(lm: NormalizedLandmark[]): boolean {
  return (["index", "middle", "ring", "pinky"] as FingerName[]).every((f) =>
    isFingerCurled(lm, f)
  );
}

// 검지만 펴져 있고 나머지(중·약·소)는 접혀 있는지 확인
// 코 가리기 제스처(Mute Screen) 사전 조건으로 사용
function isOnlyIndexExtended(lm: NormalizedLandmark[]): boolean {
  return (
    isFingerExtended(lm, "index") &&
    isFingerCurled(lm, "middle") &&
    isFingerCurled(lm, "ring") &&
    isFingerCurled(lm, "pinky")
  );
}

// 주먹 + 엄지 수평 방향 검출 (Previous/Next Page)
// - 어느 손이든, 손바닥/손등 무관하게 동작 (x 좌표 절대값 기준)
// - 엄지가 수직보다 수평에 가깝고 충분히 뻗어야 인식
function detectThumbSideDirection(lm: NormalizedLandmark[]): "left" | "right" | null {
  if (!areFingersCurled(lm)) return null;

  const thumbTip = lm[4];
  const wrist = lm[0];
  const thumbMcp = lm[2];

  const dx = thumbTip.x - wrist.x; // 양수: 오른쪽, 음수: 왼쪽
  const dy = thumbTip.y - wrist.y;

  // 수평 이동이 수직 이동보다 커야 함 (0.8 비율로 여유 허용)
  if (Math.abs(dx) < Math.abs(dy) * 0.8) return null;

  // 손목 기준 최소 수평 이동 거리 (너무 작은 움직임 무시)
  if (Math.abs(dx) < 0.07) return null;

  // 엄지 MCP → tip 이동도 충분해야 함 (손목 위치 오차 제거)
  const dxFromMcp = thumbTip.x - thumbMcp.x;
  if (Math.abs(dxFromMcp) < 0.03) return null;

  return dx < 0 ? "left" : "right";
}

// 코 가리기 제스처 검출 (Mute Screen / 페이커 제스처)
// Face Landmarker 없이 손 랜드마크만으로 코 위치를 휴리스틱으로 추정:
//   - 검지만 펴져 있을 것
//   - 손가락 끝이 화면 가로 중앙(코가 있을 위치) 근처일 것
//   - 손목보다 손가락 끝이 위에 있을 것 (팔을 들어 올린 상태)
//   - 손가락 끝이 화면 상단 65% 이내 (얼굴 영역)
function detectMuteScreen(lm: NormalizedLandmark[]): boolean {
  if (!isOnlyIndexExtended(lm)) return false;

  const indexTip = lm[8];
  const wrist = lm[0];

  const isCenterX = indexTip.x > 0.28 && indexTip.x < 0.72;
  const isRaised = indexTip.y < wrist.y - 0.05;
  const isUpperRegion = indexTip.y < 0.65;

  return isCenterX && isRaised && isUpperRegion;
}

// Victory(브이): 검지·중지는 펴지고 약지·소지는 접힘
// MediaPipe 카테고리에 의존하지 않고 좌표만으로 판정 → 어떤 모델에서도 동작
function detectVictory(lm: NormalizedLandmark[]): boolean {
  return (
    isFingerExtended(lm, "index") &&
    isFingerExtended(lm, "middle") &&
    isFingerCurled(lm, "ring") &&
    isFingerCurled(lm, "pinky")
  );
}

// 기본 제스처: 손 랜드마크 21개 좌표만으로 판정한다.
// MediaPipe든 TF.js든 21개 랜드마크를 제공하는 모든 모델에서 그대로 재사용 가능하다.
// 우선순위: Freeze(Victory) → Mute → Previous/Next
export function detectBasicGesture(landmarks: NormalizedLandmark[]): BasicGesture {
  if (detectVictory(landmarks)) return "FreezeScreen";
  if (detectMuteScreen(landmarks)) return "MuteScreen";

  const thumbDir = detectThumbSideDirection(landmarks);
  if (thumbDir === "left") return "PreviousPage";
  if (thumbDir === "right") return "NextPage";

  return null;
}

export interface GestureInput {
  landmarks: NormalizedLandmark[];
  recognizerCategory: string; // MediaPipe GestureRecognizer가 분류한 카테고리명
}

// 8개 제스처 중 정확히 하나(또는 null)로 통합 판정한다. (MediaPipe 페이지 전용)
// 기본 제스처(좌표 기반)를 먼저 검사하고, 해당하지 않으면 MediaPipe 분류 결과로 폴백한다.
// 이렇게 우선순위를 두는 이유: 예를 들어 옆으로 뻗은 엄지를 MediaPipe가 ThumbUp으로
// 오분류할 수 있으므로, 방향 기반 기본 제스처를 먼저 확정해야 한다.
export function detectGesture(input: GestureInput): Gesture {
  const { landmarks, recognizerCategory } = input;

  // 1) Victory는 MediaPipe 모델이 특히 안정적으로 잡으므로 카테고리도 신뢰
  if (recognizerCategory === "Victory") return "FreezeScreen";

  // 2) 좌표 기반 기본 제스처
  const basic = detectBasicGesture(landmarks);
  if (basic) return basic;

  // 3) 폴백: MediaPipe 4개 제스처 매핑 (그 외 카테고리는 null)
  return MEDIAPIPE_CATEGORY_MAP[recognizerCategory] ?? null;
}
