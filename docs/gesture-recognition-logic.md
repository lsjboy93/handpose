# 제스처 인식 로직

## 개요

이 프로젝트는 손동작을 **두 가지 서로 다른 기준**으로 판정한다.
하나는 MediaPipe가 이미 분류해 준 동작 카테고리를 그대로 쓰는 방식이고,
다른 하나는 손 관절 좌표를 직접 계산해 우리가 만든 규칙으로 판정하는 방식이다.

MediaPipe `GestureRecognizer`는 매 프레임 두 가지 정보를 제공한다.

1. **동작 카테고리** — `Victory`, `Open_Palm` 등 사전학습된 분류 결과
2. **손 랜드마크 21개의 좌표** — 손목·각 손가락 관절의 (x, y, z) 위치

기준 A는 1번을, 기준 B는 2번을 사용한다.

## 기준 A: MediaPipe 분류 결과 사용

MediaPipe가 이미 안정적으로 인식하는 동작은 그 카테고리명을 그대로 신뢰한다.

```ts
// lib/gestures/detection.ts
if (recognizerCategory === "Victory") return "FreezeScreen";
// ...
return MEDIAPIPE_CATEGORY_MAP[recognizerCategory] ?? null;
```

| 우리 제스처 | MediaPipe 카테고리 |
|-------------|--------------------|
| Freeze Screen | `Victory` |
| Open Palm | `Open_Palm` |
| Closed Fist | `Closed_Fist` |
| Thumb Up | `Thumb_Up` |
| Thumb Down | `Thumb_Down` |

→ **MediaPipe가 인식하는 동작 자체가 판정 기준**이다.

## 기준 B: 손 랜드마크 좌표로 직접 계산

MediaPipe의 동작 분류와 **무관하게**, 손 관절 21개 좌표만으로 우리가 규칙을 만들어 판정한다.
덕분에 MediaPipe에 없는 새로운 동작도 추가할 수 있다.

```ts
// lib/gestures/detection.ts
if (detectMuteScreen(landmarks)) return "MuteScreen";          // 좌표로 직접 계산
const thumbDir = detectThumbSideDirection(landmarks);          // 좌표로 직접 계산
if (thumbDir === "left") return "PreviousPage";
if (thumbDir === "right") return "NextPage";
```

| 우리 제스처 | 판정 규칙 (좌표 계산) |
|-------------|------------------------|
| Previous Page | 주먹 + 엄지가 화면 왼쪽을 향함 |
| Next Page | 주먹 + 엄지가 화면 오른쪽을 향함 |
| Mute Screen | 검지만 펴짐 + 손끝이 화면 중앙 상단(코 위치)에 있음 |

→ **MediaPipe 동작 목록에 묶이지 않는다.** 좌표만 있으면 임의의 규칙을 정의할 수 있다.

### 좌표 기반 판정의 핵심 도구

- **`fingerStraightness()`** — 손가락이 펴졌는지/접혔는지를 "곧음 정도"로 판정.
  `MCP→TIP 직선거리 / 마디별 경로 길이 합` 비율을 쓰며, z(깊이)까지 포함해
  손바닥/손등/옆날 어느 방향이든 강건하게 동작한다.
- **`detectThumbSideDirection()`** — 주먹 상태에서 엄지의 수평 방향 검출.
- **`detectMuteScreen()`** — 검지만 편 상태 + 손끝의 화면상 위치로 코 가리기 추정.

## 통합 판정 순서

`detectGesture()`가 매 프레임 아래 우선순위로 단 하나의 결과를 확정한다.

```
1. Victory          → FreezeScreen      (기준 A)
2. 코 가리기 휴리스틱 → MuteScreen        (기준 B)
3. 엄지 수평 방향    → Previous/Next Page (기준 B)
4. 그 외            → MediaPipe 카테고리 매핑 (기준 A)
```

> 기준 B(좌표 계산)를 기준 A(MediaPipe 분류)보다 먼저 검사하는 이유:
> 옆으로 뻗은 엄지를 MediaPipe가 `Thumb_Up`으로 오분류할 수 있으므로,
> 방향 기반 규칙을 먼저 확정해야 충돌이 없다.

## 코드 위치

| 역할 | 파일 |
|------|------|
| 판정 로직 본체 | `lib/gestures/detection.ts` |
| 제스처 타입·메타데이터 | `lib/gestures/types.ts` |
| 모델 실행 & 프레임 루프 | `pages/media-pipe/hooks/useGestureRecognizer.ts` |

```
카메라 프레임
  → useGestureRecognizer.ts   (모델 실행, 랜드마크 추출, 좌우 반전)
  → detectGesture()           (기준 A/B로 통합 판정)
  → 화면 표시
```
