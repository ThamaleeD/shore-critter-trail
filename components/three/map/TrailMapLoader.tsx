"use client";

// 3D only works in the browser, so this loads the map there and skips it on the server.

import dynamic from "next/dynamic";

const TrailMap = dynamic(() => import("./TrailMap"), {
  ssr: false,
  loading: () => <p className="p-8 text-center text-sm text-zinc-500">Loading map…</p>,
});

export default function TrailMapLoader() {
  return <TrailMap />;
}
