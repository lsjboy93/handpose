import { useRef, useState, useCallback, RefObject } from "react";
import {
  GestureRecognizer,
  FilesetResolver,
  DrawingUtils,
} from "@mediapipe/tasks-vision";
import { detectGesture } from "@/lib/gestures";
import type { Gesture } from "@/lib/gestures";

// MediaPipe GestureRecognizer가 분류하는 전체 카테고리 (고정 표시 순서)
// 매 프레임 점수가 바뀌어도 막대 순서가 흔들리지 않도록 순서를 고정한다.
export const MEDIAPIPE_CATEGORIES = [
  "Open_Palm",
  "Closed_Fist",
  "Pointing_Up",
  "Thumb_Up",
  "Thumb_Down",
  "Victory",
  "None",
] as const;

export interface CategoryScore {
  name: string;
  score: number; // 0~1
}

interface UseGestureRecognizerOptions {
  videoRef: RefObject<HTMLVideoElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  // 통합 제스처가 새로 확정될 때 호출 (8개 중 하나)
  onGesture?: (gesture: NonNullable<Gesture>) => void;
}

export function useGestureRecognizer({
  videoRef,
  canvasRef,
  onGesture,
}: UseGestureRecognizerOptions) {
  const [status, setStatus] = useState("카메라 시작 버튼을 눌러주세요.");
  const [gesture, setGesture] = useState<Gesture>(null);
  const [score, setScore] = useState(0); // 0~1 신뢰도 (MediaPipe 분류 점수)
  const [categoryScores, setCategoryScores] = useState<CategoryScore[]>([]); // 전체 카테고리 점수
  const [isRunning, setIsRunning] = useState(false);

  const recognizerRef = useRef<GestureRecognizer | null>(null);
  const lastVideoTimeRef = useRef(-1);
  const runningRef = useRef(false);
  // 이전 프레임의 제스처를 기억해 변경 시에만 setState/콜백 호출 (불필요한 리렌더 방지)
  const lastGestureRef = useRef<Gesture>(null);

  const loop = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!runningRef.current || !video || !canvas || !recognizerRef.current) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const now = performance.now();

    // 동일 프레임을 중복 처리하지 않도록 currentTime 비교
    if (video.currentTime !== lastVideoTimeRef.current) {
      lastVideoTimeRef.current = video.currentTime;

      // 캔버스를 영상 해상도에 맞춤 (영상 크기가 바뀔 경우 대응)
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const results = recognizerRef.current.recognizeForVideo(video, now);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // 손 랜드마크 및 연결선 그리기
      if (results.landmarks?.length) {
        const utils = new DrawingUtils(ctx);
        for (const landmarks of results.landmarks) {
          utils.drawConnectors(landmarks, GestureRecognizer.HAND_CONNECTIONS, {
            color: "#4f9dff",
            lineWidth: 3,
          });
          utils.drawLandmarks(landmarks, { color: "#ffffff", lineWidth: 1, radius: 3 });
        }
      }

      if (results.gestures?.length && results.landmarks?.length) {
        const categories = results.gestures[0]; // 첫 번째 손의 전체 카테고리(점수순)
        const top = categories[0]; // 최상위 제스처
        const landmarks = results.landmarks[0];

        // 화면을 CSS로 좌우 반전했으므로 랜드마크 x좌표도 반전 (1 - x)
        // 이렇게 해야 방향 검출이 사용자가 보는 화면 기준으로 일치함
        const mirroredLandmarks = landmarks.map((lm) => ({ ...lm, x: 1 - lm.x }));

        // 8개 제스처 중 하나로 통합 판정
        const detected = detectGesture({
          landmarks: mirroredLandmarks,
          recognizerCategory: top.categoryName,
        });

        setScore(top.score);

        // 전체 카테고리 점수를 고정 순서로 정리 (막대 표시용)
        const scoreByName = new Map(categories.map((c) => [c.categoryName, c.score]));
        setCategoryScores(
          MEDIAPIPE_CATEGORIES.map((name) => ({ name, score: scoreByName.get(name) ?? 0 }))
        );

        // 이전 프레임과 달라진 경우에만 상태 업데이트 + 콜백 호출
        if (detected !== lastGestureRef.current) {
          lastGestureRef.current = detected;
          setGesture(detected);
          if (detected) onGesture?.(detected);
        }
      } else {
        // 손이 감지되지 않으면 상태 초기화
        setScore(0);
        setCategoryScores([]);
        if (lastGestureRef.current !== null) {
          lastGestureRef.current = null;
          setGesture(null);
        }
      }
    }

    requestAnimationFrame(loop);
  }, [videoRef, canvasRef, onGesture]);

  const start = useCallback(async () => {
    try {
      setStatus("모델 로딩 중...");

      // WASM 런타임 초기화 (로컬 public 폴더에서 로드 → 오프라인 동작 가능)
      const vision = await FilesetResolver.forVisionTasks("/mediapipe/wasm");

      // 제스처 인식 모델 로드 (hand_landmarker + hand_gesture_recognizer 파이프라인)
      recognizerRef.current = await GestureRecognizer.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: "/mediapipe/models/gesture_recognizer.task",
          delegate: "GPU", // GPU 가속 사용 (미지원 환경에서는 자동으로 CPU 폴백)
        },
        runningMode: "VIDEO",
        numHands: 1,
        // 전체 카테고리 점수를 받기 위해 임계값/개수 제한 해제 (기본은 top-1만 반환)
        cannedGesturesClassifierOptions: {
          scoreThreshold: 0,
          maxResults: -1,
        },
      });

      setStatus("카메라 권한 요청 중...");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480 },
        audio: false,
      });

      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      await video.play();

      runningRef.current = true;
      setIsRunning(true);
      setStatus("인식 중... 손 제스쳐를 보여주세요.");
      requestAnimationFrame(loop);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setStatus(`오류: ${message} (카메라 권한/HTTPS 확인 필요)`);
    }
  }, [videoRef, loop]);

  return { status, gesture, score, categoryScores, start, isRunning };
}
