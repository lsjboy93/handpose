import { GESTURE_META } from "@/lib/gestures";
import type { Gesture } from "@/lib/gestures";

interface GestureDisplayProps {
  gesture: Gesture;
  score: number; // 0~1
}

export function GestureDisplay({ gesture, score }: GestureDisplayProps) {
  const meta = gesture ? GESTURE_META[gesture] : null;

  return (
    <div className="bg-gray-800 rounded-xl p-4">
      <p className="text-gray-400 text-sm mb-2">인식된 제스처</p>

      {meta ? (
        <div className="flex items-center gap-3">
          <span className="text-4xl">{meta.emoji}</span>
          <div>
            <p className="text-xl font-bold">{meta.label}</p>
            <div className="flex items-center gap-2 mt-0.5">
              {/* 제스처 출처(기본/MediaPipe)를 뱃지로 구분 표시 */}
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded ${
                  meta.source === "basic"
                    ? "bg-indigo-600 text-indigo-100"
                    : "bg-gray-600 text-gray-100"
                }`}
              >
                {meta.source === "basic" ? "기본" : "MediaPipe"}
              </span>
              <span className="text-blue-400 text-xs">
                신뢰도 {(score * 100).toFixed(0)}%
              </span>
            </div>
          </div>
        </div>
      ) : (
        <p className="text-2xl font-bold text-gray-600">—</p>
      )}
    </div>
  );
}
