// 인식 가능한 전체 제스처 (MediaPipe 4개 + 기본 4개 = 총 8개)
// 매 프레임 이 중 정확히 하나(또는 null)로만 판정된다.
export type Gesture =
  // MediaPipe 사전학습 모델이 분류하는 제스처
  | "OpenPalm"
  | "ClosedFist"
  | "ThumbUp"
  | "ThumbDown"
  // 기본 제스처 (랜드마크 기반 커스텀 판정)
  | "PreviousPage"
  | "NextPage"
  | "FreezeScreen"
  | "MuteScreen"
  | null;

// 기본 제스처: 손 좌표만으로 판정되는 4개 (모든 모델 공통)
export type BasicGesture =
  | "PreviousPage"
  | "NextPage"
  | "FreezeScreen"
  | "MuteScreen"
  | null;

export type GestureSource = "mediapipe" | "basic";

export interface GestureMeta {
  emoji: string;
  label: string;
  source: GestureSource;
  description: string;
}

export const GESTURE_META: Record<NonNullable<Gesture>, GestureMeta> = {
  // --- MediaPipe ---
  OpenPalm: { emoji: "🖐️", label: "Open Palm", source: "mediapipe", description: "손바닥 펴기" },
  ClosedFist: { emoji: "✊", label: "Closed Fist", source: "mediapipe", description: "주먹" },
  ThumbUp: { emoji: "👍", label: "Thumb Up", source: "mediapipe", description: "엄지 위로" },
  ThumbDown: { emoji: "👎", label: "Thumb Down", source: "mediapipe", description: "엄지 아래로" },
  // --- 기본 ---
  PreviousPage: { emoji: "👈", label: "Previous Page", source: "basic", description: "주먹 + 엄지 왼쪽" },
  NextPage: { emoji: "👉", label: "Next Page", source: "basic", description: "주먹 + 엄지 오른쪽" },
  FreezeScreen: { emoji: "✌️", label: "Freeze Screen", source: "basic", description: "브이(Victory)" },
  MuteScreen: { emoji: "🤫", label: "Mute Screen", source: "basic", description: "검지로 코 가리기 (페이커)" },
};

// MediaPipe GestureRecognizer의 카테고리명 → 통합 Gesture 키 매핑
// (기본 제스처로 판정되지 않은 경우의 폴백용)
export const MEDIAPIPE_CATEGORY_MAP: Record<string, Gesture> = {
  Open_Palm: "OpenPalm",
  Closed_Fist: "ClosedFist",
  Thumb_Up: "ThumbUp",
  Thumb_Down: "ThumbDown",
};
