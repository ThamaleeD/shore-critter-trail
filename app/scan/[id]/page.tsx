// The page a mural's tag opens. Scanning the QR code or tapping the NFC tag both just open a link
// like /scan/s3, and this page plays the "critter pops out and dances" reveal for that mural.
//
// DEMO ONLY: right now anyone who visits the link "collects" the critter. Before launch, the link will carry
// a one-time code from the tag that the server checks (so a shared screenshot of a QR code can't be used).

import { Suspense } from "react";
import ScanRevealLoader from "@/components/scan/ScanRevealLoader";
import { SAMPLE_SPOTS } from "@/lib/trail-data";

// one ready-made page per mural (/scan/s1 ... /scan/s5), so the app also works as plain files
export function generateStaticParams() {
  return SAMPLE_SPOTS.map((s) => ({ id: s.id }));
}

// Reading which mural was scanned (the "s3" part of the link) happens inside <Suspense>,
// so the page shell shows straight away while that's worked out.
async function Reveal({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ScanRevealLoader spotId={id} />;
}

export default function ScanPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="relative flex flex-1 flex-col bg-[#8ED0F0]">
      <div className="relative flex-1 min-h-[560px]">
        <Suspense fallback={<p className="p-8 text-center text-sm italic text-[#3B2A1A]/70">Reading the tag…</p>}>
          <Reveal params={params} />
        </Suspense>
      </div>
    </main>
  );
}
