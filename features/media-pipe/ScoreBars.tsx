import type { CategoryScore } from "./useGestureRecognizer";

interface ScoreBarsProps {
  scores: CategoryScore[];
}

// MediaPipe 전체 카테고리별 신뢰도를 막대로 표시
export function ScoreBars({ scores }: ScoreBarsProps) {
  return (
    <div className="bg-gray-800 rounded-xl p-3">
      <p className="text-gray-400 text-xs mb-2">전체 제스처 신뢰도</p>

      {scores.length === 0 ? (
        <p className="text-gray-600 text-xs">손이 감지되지 않음</p>
      ) : (
        <div className="space-y-1.5">
          {scores.map(({ name, score }) => (
            <div key={name}>
              <div className="flex justify-between text-[11px] mb-0.5">
                <span className="text-gray-300">{name}</span>
                <span className="text-gray-400">{(score * 100).toFixed(0)}%</span>
              </div>
              {/* 신뢰도 비율만큼 채워지는 막대 */}
              <div className="h-1.5 bg-gray-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-500 rounded-full transition-[width] duration-100"
                  style={{ width: `${Math.round(score * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
