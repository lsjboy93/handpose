import Link from "next/link";
import { useRouter } from "next/router";
import type { ReactNode } from "react";

// 좌측 네비게이션 항목 (경로 + 라벨)
const NAV_ITEMS = [
  { href: "/", label: "홈", emoji: "🏠" },
  { href: "/media-pipe", label: "MediaPipe", emoji: "✋" },
  { href: "/tfjs-handpose", label: "TF.js Hand Pose", emoji: "🤚" },
];

export function Layout({ children }: { children: ReactNode }) {
  const router = useRouter();

  return (
    <div className="flex h-screen overflow-hidden">
      {/* 좌측 네비게이션 */}
      <nav className="w-44 shrink-0 bg-gray-950 border-r border-gray-800 flex flex-col py-4 px-3 gap-1">
        <p className="text-gray-500 text-xs font-semibold px-2 mb-2">제스처 인식</p>
        {NAV_ITEMS.map(({ href, label, emoji }) => {
          const isActive = router.pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition ${
                isActive
                  ? "bg-blue-600 text-white font-semibold"
                  : "text-gray-400 hover:bg-gray-800 hover:text-white"
              }`}
            >
              <span>{emoji}</span>
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      {/* 페이지 본문 (h-full 페이지는 채우고, 긴 페이지는 스크롤) */}
      <div className="flex-1 min-w-0 overflow-auto">{children}</div>
    </div>
  );
}
