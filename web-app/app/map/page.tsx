import Link from "next/link";
import StorybookMapLoader from "@/components/map3d/StorybookMapLoader";
// Earlier versions are still in the project: components/map (flat paper map) and components/three/map (3D street map).

export default function MapPage() {
  return (
    <main className="flex flex-1 flex-col bg-[#D6E6EE] text-[#4A3826]">
      <header className="flex items-center justify-between px-6 py-4">
        <h1 className="text-xl font-semibold">Trail map</h1>
        <Link href="/" className="text-sm text-[#6B5137] underline">
          ← Critter
        </Link>
      </header>
      {/* the map fills this box completely */}
      <div className="relative flex-1 min-h-[480px]">
        <div className="absolute inset-0">
          <StorybookMapLoader />
        </div>
      </div>
    </main>
  );
}
