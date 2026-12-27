import Link from "next/link";
import CritterStageLoader from "@/components/three/CritterStageLoader";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col bg-[#EAF3EC] text-[#1F3B2C]">
      <header className="flex items-start justify-between gap-4 px-6 pt-6">
        <div>
          <h1 className="text-2xl font-semibold">Shore Critter Trail</h1>
          <p className="text-sm text-[#4A6656]">Drag to spin · Scroll or pinch to zoom · Tap the critter to make it jump</p>
        </div>
        <Link href="/map" className="rounded-full bg-[#2E6B4F] px-4 py-2 text-sm font-medium text-white">
          Open map →
        </Link>
      </header>
      {/* the 3D canvas fills this box completely */}
      <div className="relative flex-1 min-h-[480px]">
        <div className="absolute inset-0">
          <CritterStageLoader />
        </div>
      </div>
    </main>
  );
}
