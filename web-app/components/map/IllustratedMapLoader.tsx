"use client";

// Loads the illustrated map in the browser only (it measures the screen and uses the card-flip's 3D).

import dynamic from "next/dynamic";

const IllustratedMap = dynamic(() => import("./IllustratedMap"), {
  ssr: false,
  loading: () => <p className="p-8 text-center text-sm text-[#6B5137]">Unrolling the map…</p>,
});

export default function IllustratedMapLoader() {
  return <IllustratedMap />;
}
