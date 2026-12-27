"use client";

// The app reads your saved passport from this browser, so it loads in the browser only.
import dynamic from "next/dynamic";

const TrailApp = dynamic(() => import("./TrailApp"), {
  ssr: false,
  loading: () => <p style={{ padding: 40, textAlign: "center", color: "#5E6A63", fontFamily: "Inter, system-ui, sans-serif" }}>Loading the Shore Critter Trail…</p>,
});

export default function TrailAppLoader() {
  return <TrailApp />;
}
