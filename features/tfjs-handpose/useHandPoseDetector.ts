import { useRef, useState, useCallback, RefObject } from "react";
import * as tf from "@tensorflow/tfjs-core";
import "@tensorflow/tfjs-backend-webgl"; // WebGL 백엔드 등록 (부수효과 import)
import * as handPoseDetection from "@tensorflow-models/hand-pose-detection";
import { detectBasicGesture } from "@/lib/gestures";
import type { BasicGesture } from "@/lib/gestures";

// WebGL float16 텍스처가 landmark 모델 추론 시 NaN을 유발하는 환경 대비 float32 강제
tf.env().set("WEBGL_FORCE_F16_TEXTURES", false);
tf.env().set("WEBGL_RENDER_FLOAT32_ENABLED", true);

// 손 랜드마크 연결선 (MediaPipe 표준 21개 관절 기준)
const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],          // thumb
  [0, 5], [5, 6], [6, 7], [7, 8],          // index
  [5, 9], [9, 10], [10, 11], [11, 12],     // middle
  [9, 13], [13, 14], [14, 15], [15, 16],   // ring
  [13, 17], [17, 18], [18, 19], [19, 20],  // pinky
  [0, 17],                                 // palm base
];

// TF.js hand-pose-detection 모델이 직접 제공하는 원본 정보
// (이 모델은 동작 카테고리를 분류하지 않고, 손 좌표/방향/신뢰도만 출력한다)
export interface HandInfo {
  handedness: string; // "Left" | "Right"
  score: number;      // 0~1 검출 신뢰도
  keypointCount: number;
}

interface UseHandPoseDetectorOptions {
  videoRef: RefObject<HTMLVideoElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  onBasicGesture?: (gesture: NonNullable<BasicGesture>) => void;
}

export function useHandPoseDetector({
  videoRef,
  canvasRef,
  onBasicGesture,
}: UseHandPoseDetectorOptions) {
  const [status, setStatus] = useState("카메라 시작 버튼을 눌러주세요.");
  const [basicGesture, setBasicGesture] = useState<BasicGesture>(null);
  const [handInfo, setHandInfo] = useState<HandInfo | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  const detectorRef = useRef<handPoseDetection.HandDetector | null>(null);
  const runningRef = useRef(false);
  const lastGestureRef = useRef<BasicGesture>(null);

  const loop = useCallback(async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!runningRef.current || !video || !canvas || !detectorRef.current) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      requestAnimationFrame(loop);
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    // flipHorizontal: false → 화면 미러링은 CSS로, 좌표 반전은 직접 처리 (MediaPipe 페이지와 동일)
    let hands;
    try {
      hands = await detectorRef.current.estimateHands(video, { flipHorizontal: false });
    } catch (err) {
      // 추론 중 에러를 상태바에 노출 (루프는 계속 유지)
      const message = err instanceof Error ? err.message : String(err);
      setStatus(`추론 오류: ${message}`);
      requestAnimationFrame(loop);
      return;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (hands.length > 0) {
      const hand = hands[0];
      const kp = hand.keypoints; // 픽셀 좌표 [{x, y, name}]

      // 랜드마크 그리기 (픽셀 좌표 그대로)
      ctx.strokeStyle = "#4f9dff";
      ctx.lineWidth = 3;
      for (const [a, b] of HAND_CONNECTIONS) {
        ctx.beginPath();
        ctx.moveTo(kp[a].x, kp[a].y);
        ctx.lineTo(kp[b].x, kp[b].y);
        ctx.stroke();
      }
      ctx.fillStyle = "#ffffff";
      for (const p of kp) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // 모델 원본 출력 표시
      setHandInfo({
        handedness: hand.handedness ?? "?",
        score: hand.score ?? 0,
        keypointCount: kp.length,
      });

      // 판정 로직(0~1 정규화 좌표 기준)에 맞게 변환 + 화면 미러링에 맞춰 x 반전(1 - x)
      const normalized = kp.map((p) => ({
        x: 1 - p.x / canvas.width,
        y: p.y / canvas.height,
        z: 0, // TF.js 2D 키포인트에는 깊이가 없으므로 0 (straightness는 2D로 계산)
        visibility: 1,
      }));

      const detected = detectBasicGesture(normalized);
      if (detected !== lastGestureRef.current) {
        lastGestureRef.current = detected;
        setBasicGesture(detected);
        if (detected) onBasicGesture?.(detected);
      }
    } else {
      // 손 미검출 시 초기화
      setHandInfo(null);
      if (lastGestureRef.current !== null) {
        lastGestureRef.current = null;
        setBasicGesture(null);
      }
    }

    requestAnimationFrame(loop);
  }, [videoRef, canvasRef, onBasicGesture]);

  const start = useCallback(async () => {
    try {
      setStatus("모델 로딩 중...");

      // WebGL 백엔드 준비
      await tf.setBackend("webgl");
      await tf.ready();

      // tfjs 런타임 + 로컬 lite 모델 경로 → 인터넷 없이 동작
      detectorRef.current = await handPoseDetection.createDetector(
        handPoseDetection.SupportedModels.MediaPipeHands,
        {
          runtime: "tfjs",
          modelType: "lite",
          detectorModelUrl: "/tfjs/detector-lite/model.json",
          landmarkModelUrl: "/tfjs/landmark-lite/model.json",
          maxHands: 1,
        }
      );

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

  return { status, basicGesture, handInfo, start, isRunning };
}
