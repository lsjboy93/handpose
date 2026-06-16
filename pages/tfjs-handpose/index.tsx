import { useRef, useCallback } from "react";
import type { NextPage } from "next";
import { useHandPoseDetector } from "@/features/tfjs-handpose/useHandPoseDetector";
import { GESTURE_META } from "@/lib/gestures";
import type { BasicGesture } from "@/lib/gestures";

// 기본 제스처 가이드 (좌표 기반 4개)
const BASIC_ENTRIES = Object.entries(GESTURE_META).filter(([, m]) => m.source === "basic");

const TfjsHandposePage: NextPage = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const handleBasicGesture = useCallback((gesture: NonNullable<BasicGesture>) => {
    console.log("[BasicGesture]", gesture);
  }, []);

  const { status, basicGesture, handInfo, start, isRunning } = useHandPoseDetector({
    videoRef,
    canvasRef,
    onBasicGesture: handleBasicGesture,
  });

  const meta = basicGesture ? GESTURE_META[basicGesture] : null;

  return (
    <div className="h-full bg-gray-900 text-white flex flex-col overflow-hidden">
      <header className="shrink-0 py-3 px-6 border-b border-gray-700">
        <h1 className="text-xl font-bold">웹 제스쳐 인식 — TF.js Hand Pose Detection</h1>
        <p className="text-gray-400 text-xs mt-0.5">
          TensorFlow.js 손 랜드마크 모델. 모든 처리는 클라이언트에서 실행되며 모델은 로컬에서 로드됩니다.
        </p>
      </header>

      <main className="flex-1 min-h-0 flex flex-col lg:flex-row gap-4 p-4">
        {/* 카메라 영역 */}
        <div className="relative flex-1 min-h-0 bg-black rounded-xl overflow-hidden">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-contain scale-x-[-1]"
          />
          <canvas ref={canvasRef} className="absolute inset-0 w-full h-full object-contain scale-x-[-1]" />
          <div className="absolute bottom-3 left-3 bg-black/60 text-xs px-3 py-1 rounded-full">
            {status}
          </div>
        </div>

        {/* 사이드 패널 */}
        <div className="w-full lg:w-64 shrink-0 flex flex-col gap-3 overflow-y-auto">
          {!isRunning && (
            <button
              onClick={start}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold text-sm transition"
            >
              카메라 시작
            </button>
          )}

          {/* 인식된 기본 제스처 */}
          <div className="bg-gray-800 rounded-xl p-4">
            <p className="text-gray-400 text-sm mb-2">인식된 제스처</p>
            {meta ? (
              <div className="flex items-center gap-3">
                <span className="text-4xl">{meta.emoji}</span>
                <div>
                  <p className="text-xl font-bold">{meta.label}</p>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-600 text-indigo-100">
                    기본
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-2xl font-bold text-gray-600">—</p>
            )}
          </div>

          {/* 모델 원본 출력 (TF.js가 직접 제공하는 정보) */}
          <div className="bg-gray-800 rounded-xl p-3 text-xs space-y-1">
            <p className="font-semibold text-gray-300 mb-1">모델 원본 출력</p>
            <p className="text-gray-400 mb-2">
              이 모델은 동작을 분류하지 않고 손 좌표/방향만 제공합니다.
            </p>
            {handInfo ? (
              <>
                <p>손 방향: <b>{handInfo.handedness}</b></p>
                <p>검출 신뢰도: <b>{Number.isFinite(handInfo.score) ? `${(handInfo.score * 100).toFixed(0)}%` : "—"}</b></p>
                <p>랜드마크 수: <b>{handInfo.keypointCount}</b></p>
              </>
            ) : (
              <p className="text-gray-600">손이 감지되지 않음</p>
            )}
          </div>

          {/* 기본 제스처 가이드 */}
          <div className="bg-indigo-950 border border-indigo-700 rounded-xl p-3 text-xs space-y-1">
            <p className="font-semibold text-indigo-300 mb-1">🔧 기본 제스처</p>
            <p className="text-gray-400 mb-1">손 좌표 기반 · 모든 모델 공통</p>
            {BASIC_ENTRIES.map(([key, { emoji, label, description }]) => (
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

export default TfjsHandposePage;
