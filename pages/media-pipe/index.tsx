import { useRef, useCallback } from "react";
import type { NextPage } from "next";
import { useGestureRecognizer } from "@/features/media-pipe/useGestureRecognizer";
import { GestureDisplay } from "@/features/media-pipe/GestureDisplay";
import { ScoreBars } from "@/features/media-pipe/ScoreBars";
import { GESTURE_META } from "@/lib/gestures";
import type { Gesture } from "@/lib/gestures";

// 가이드를 출처별로 묶어서 렌더링하기 위한 분류
const BASIC_ENTRIES = Object.entries(GESTURE_META).filter(([, m]) => m.source === "basic");
const MEDIAPIPE_ENTRIES = Object.entries(GESTURE_META).filter(([, m]) => m.source === "mediapipe");

const MediaPipePage: NextPage = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const handleGesture = useCallback((gesture: NonNullable<Gesture>) => {
    console.log("[Gesture]", gesture);
  }, []);

  const { status, gesture, score, categoryScores, start, isRunning } = useGestureRecognizer({
    videoRef,
    canvasRef,
    onGesture: handleGesture,
  });

  return (
    // h-screen + overflow-hidden 으로 뷰포트 높이를 고정해 스크롤 방지
    <div className="h-full bg-gray-900 text-white flex flex-col overflow-hidden">
      <header className="shrink-0 py-3 px-6 border-b border-gray-700">
        <h1 className="text-xl font-bold">웹 제스쳐 인식 — MediaPipe</h1>
        <p className="text-gray-400 text-xs mt-0.5">
          브라우저 카메라로 손 제스쳐를 인식합니다. 모든 처리는 클라이언트에서 실행됩니다.
        </p>
      </header>

      {/* flex-1 + min-h-0 으로 남은 공간을 채우되 헤더/푸터를 밀어내지 않음 */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row gap-4 p-4">
        {/* 카메라 영역: min-h-0 으로 부모 높이를 초과하지 않도록 제한 */}
        <div className="relative flex-1 min-h-0 bg-black rounded-xl overflow-hidden">
          {/* scale-x-[-1]: 셀피 카메라처럼 좌우 반전하여 자연스러운 거울 뷰 제공 */}
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-contain scale-x-[-1]"
          />
          {/* object-contain + 동일 내부 해상도로 비디오와 레터박스를 일치시켜 랜드마크 좌표를 정렬 */}
          <canvas ref={canvasRef} className="absolute inset-0 w-full h-full object-contain scale-x-[-1]" />
          <div className="absolute bottom-3 left-3 bg-black/60 text-xs px-3 py-1 rounded-full">
            {status}
          </div>
        </div>

        {/* 사이드 패널: 스크롤 가능하되 패널 자체가 화면을 넘지 않도록 */}
        <div className="w-full lg:w-64 shrink-0 flex flex-col gap-3 overflow-y-auto">
          {!isRunning && (
            <button
              onClick={start}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold text-sm transition"
            >
              카메라 시작
            </button>
          )}

          <GestureDisplay gesture={gesture} score={score} />

          {/* 전체 카테고리 신뢰도 막대 */}
          <ScoreBars scores={categoryScores} />

          {/* 기본 제스처 가이드 */}
          <div className="bg-indigo-950 border border-indigo-700 rounded-xl p-3 text-xs space-y-1">
            <p className="font-semibold text-indigo-300 mb-1">🔧 기본 제스처</p>
            {BASIC_ENTRIES.map(([key, { emoji, label, description }]) => (
              <p key={key}>
                {emoji} <b>{label}</b>
                <span className="text-gray-400"> — {description}</span>
              </p>
            ))}
          </div>

          {/* MediaPipe 제스처 가이드 */}
          <div className="bg-gray-800 rounded-xl p-3 text-xs space-y-1">
            <p className="font-semibold text-gray-300 mb-1">MediaPipe 제스처</p>
            {MEDIAPIPE_ENTRIES.map(([key, { emoji, label, description }]) => (
              <p key={key}>
                {emoji} <b>{label}</b>
                <span className="text-gray-400"> — {description}</span>
              </p>
            ))}
          </div>
        </div>
      </main>

      <footer className="shrink-0 text-center text-xs text-gray-600 py-2">
        영상은 서버로 전송되지 않습니다.
      </footer>
    </div>
  );
};

export default MediaPipePage;
