"use client";

// Finds which mural was scanned and plays its pop-out reveal. "Add to passport" saves it in the passport and opens the app.

import { useRouter } from "next/navigation";
import Link from "next/link";
import PopOutReveal from "../three/collect/PopOutReveal";
import { SAMPLE_SPOTS } from "@/lib/trail-data";
import { collectInPassport } from "@/lib/passport";

export default function ScanReveal({ spotId }: { spotId: string }) {
  const router = useRouter();
  const index = SAMPLE_SPOTS.findIndex((s) => s.id === spotId);
  if (index === -1) {
    return (
      <div className="p-10 text-center text-white" style={{ fontFamily: "Georgia, serif" }}>
        <p className="text-xl italic">Hmm, we don&apos;t know this tag.</p>
        <Link href="/" className="mt-4 inline-block underline">
          Open the app
        </Link>
      </div>
    );
  }
  return (
    <PopOutReveal
      spot={SAMPLE_SPOTS[index]} number={index + 1} total={SAMPLE_SPOTS.length} onDone={() => {
        collectInPassport(spotId);
        router.push("/");
      }}
    />
  );
}
