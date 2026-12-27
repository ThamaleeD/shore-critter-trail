"use client";

// 3D only works in the browser, so this loads the stage there and skips it on the server.

import dynamic from "next/dynamic";

const CritterStage = dynamic(() => import("./CritterStage"), {
  ssr: false,
  loading: () => <p className="p-8 text-center text-sm text-zinc-500">Loading critter…</p>,
});

export default function CritterStageLoader() {
  return <CritterStage />;
}
