"use client";

// Loads the reveal in the browser only (3D can't run on the server).

import dynamic from "next/dynamic";

const ScanReveal = dynamic(() => import("./ScanReveal"), {
  ssr: false,
  loading: () => <p className="p-8 text-center text-sm italic text-white/70">Reading the tag…</p>,
});

export default function ScanRevealLoader({ spotId }: { spotId: string }) {
  return <ScanReveal spotId={spotId} />;
}
