"use client";

// The storybook trail map: the real North Shore drawn like an old paper map,
// with a dotted trail linking the murals in order and a numbered stop for each critter.
//  - Found critters show their face in colour; ones you haven't found show a "?" silhouette.
//  - Drag to move, scroll or pinch to zoom, tap a stop to see it.
//  - Map data © OpenStreetMap contributors.

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import CollectCard from "../three/collect/CollectCard";
import { buildMapDrawing, orderStops, smoothTrail } from "./mapDrawing";
import { LABELS, MAP, MAP_CREDIT, type Pt } from "@/lib/north-shore-map";
import { SAMPLE_PLAYER_POSITION, SAMPLE_SHOPS, SAMPLE_SPOTS, type MuralSpot } from "@/lib/trail-data";

const INK = "#6B5137";
const PAPER = "#F3E7CC";
const TRAIL_RED = "#B8432F";
const MIN_WIDTH = 30; // most zoomed in (map units across the screen)
const MAX_WIDTH = 320; // most zoomed out

type View = { cx: number; cz: number; w: number };

export default function IllustratedMap() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [collectedIds, setCollectedIds] = useState(() => new Set(SAMPLE_SPOTS.filter((s) => s.collected).map((s) => s.id)));
  const [collectingId, setCollectingId] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(false);

  // stops in walking order, numbered 1, 2, 3…
  const stops = useMemo(
    () => orderStops(SAMPLE_SPOTS, SAMPLE_PLAYER_POSITION).map((s) => ({ ...s, collected: collectedIds.has(s.id) })),
    [collectedIds],
  );
  const trail = useMemo(() => smoothTrail(stops.map((s) => s.position)), [stops]);
  const selectedStop = stops.find((s) => s.id === selectedId) ?? null;
  const selectedShop = SAMPLE_SHOPS.find((s) => s.id === selectedId) ?? null;
  const collectingStop = stops.find((s) => s.id === collectingId) ?? null;
  const collectedCount = stops.filter((s) => s.collected).length;

  // ---------- moving around (drag, scroll, pinch) ----------
  const svg = useRef<SVGSVGElement>(null);
  const view = useRef<View>({ cx: -20, cz: 0, w: MAX_WIDTH });
  const glide = useRef<number | null>(null);

  const applyView = useCallback(() => {
    const el = svg.current;
    if (!el) return;
    const { cx, cz, w } = view.current;
    const h = (w * el.clientHeight) / Math.max(1, el.clientWidth);
    el.setAttribute("viewBox", `${cx - w / 2} ${cz - h / 2} ${w} ${h}`);
  }, []);

  const clamp = (v: View): View => ({
    w: Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, v.w)),
    cx: Math.min(MAP.bounds.maxX, Math.max(MAP.bounds.minX, v.cx)),
    cz: Math.min(MAP.bounds.maxZ, Math.max(MAP.bounds.minZ, v.cz)),
  });

  // smoothly move the view somewhere
  const glideTo = useCallback(
    (target: View, seconds = 0.9) => {
      if (glide.current) cancelAnimationFrame(glide.current);
      const from = { ...view.current };
      const to = clamp(target);
      const start = performance.now();
      const step = (now: number) => {
        const p = Math.min(1, (now - start) / (seconds * 1000));
        const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        view.current = { cx: from.cx + (to.cx - from.cx) * e, cz: from.cz + (to.cz - from.cz) * e, w: from.w + (to.w - from.w) * e };
        applyView();
        glide.current = p < 1 ? requestAnimationFrame(step) : null;
      };
      glide.current = requestAnimationFrame(step);
    },
    [applyView],
  );

  // when the map opens: start zoomed out, then glide in to the trail
  useEffect(() => {
    applyView();
    const xs = SAMPLE_SPOTS.map((s) => s.position[0]);
    const zs = SAMPLE_SPOTS.map((s) => s.position[1]);
    const centre = { cx: (Math.min(...xs) + Math.max(...xs)) / 2, cz: (Math.min(...zs) + Math.max(...zs)) / 2 };
    const t = setTimeout(() => glideTo({ ...centre, w: (Math.max(...xs) - Math.min(...xs)) * 1.5 }, 1.8), 400);
    const onResize = () => applyView();
    window.addEventListener("resize", onResize);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", onResize);
    };
  }, [applyView, glideTo]);

  // fingers / mouse currently pressed, for dragging and pinching
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);

  const unitsPerPixel = () => view.current.w / Math.max(1, svg.current?.clientWidth ?? 1);

  function onPointerDown(e: React.PointerEvent) {
    if (glide.current) cancelAnimationFrame(glide.current);
    glide.current = null;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved.current = 0;
  }
  function onPointerMove(e: React.PointerEvent) {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const all = [...pointers.current.entries()];
    if (all.length === 1) {
      // one finger: drag the map
      const k = unitsPerPixel();
      view.current = clamp({ ...view.current, cx: view.current.cx - (e.clientX - prev.x) * k, cz: view.current.cz - (e.clientY - prev.y) * k });
    } else if (all.length === 2) {
      // two fingers: pinch to zoom
      const other = all.find(([id]) => id !== e.pointerId)![1];
      const before = Math.hypot(prev.x - other.x, prev.y - other.y);
      const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      if (before > 0) view.current = clamp({ ...view.current, w: view.current.w * (before / after) });
    }
    moved.current += Math.abs(e.clientX - prev.x) + Math.abs(e.clientY - prev.y);
    // only "hold on" to the pointer once it's clearly a drag, so plain taps still reach the stops
    if (moved.current > 8 && !(e.currentTarget as Element).hasPointerCapture(e.pointerId)) {
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    applyView();
  }
  function onPointerUp(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId);
  }
  // scroll wheel: zoom in or out around the mouse
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const k = view.current.w / rect.width;
      const ux = view.current.cx + (e.clientX - rect.left - rect.width / 2) * k;
      const uz = view.current.cz + (e.clientY - rect.top - rect.height / 2) * k;
      const factor = Math.exp(e.deltaY * 0.0015);
      const w = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, view.current.w * factor));
      const s = w / view.current.w;
      view.current = clamp({ w, cx: ux - (ux - view.current.cx) * s, cz: uz - (uz - view.current.cz) * s });
      applyView();
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [applyView]);

  // a tap (not a drag) on a stop or shop opens it
  function tap(id: string, position: Pt) {
    if (moved.current > 8) return;
    setSelectedId(id);
    setListOpen(false);
    glideTo({ cx: position[0], cz: position[1] + Math.min(view.current.w, 60) * 0.12, w: Math.min(view.current.w, 60) });
  }

  function finishCollecting() {
    if (!collectingId) return;
    const id = collectingId;
    setCollectedIds((prev) => new Set(prev).add(id));
    setCollectingId(null);
  }

  return (
    <div className="relative h-full w-full overflow-clip select-none" style={{ background: PAPER }}>
      <svg
        ref={svg}
        className="h-full w-full touch-none cursor-grab active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClick={(e) => {
          if (e.target === svg.current && moved.current < 8) setSelectedId(null);
        }}
        role="img"
        aria-label="Illustrated map of the North Shore critter trail"
      >
        <BaseMap />

        {/* the dotted trail: a soft shadow, then marching red dashes */}
        <path d={trail} fill="none" stroke="#FFF8E6" strokeWidth={2.2} strokeLinecap="round" opacity={0.9} />
        <path d={trail} fill="none" stroke={TRAIL_RED} strokeWidth={1.1} strokeLinecap="round" strokeDasharray="0.1 2.4" className="trail-march" />

        {/* you are here */}
        <g transform={`translate(${SAMPLE_PLAYER_POSITION[0]} ${SAMPLE_PLAYER_POSITION[1]})`}>
          <circle r={3.2} fill="#2F80ED" opacity={0.18} className="you-pulse" />
          <circle r={1.3} fill="#2F80ED" stroke="#fff" strokeWidth={0.5} />
          <text y={3.8} textAnchor="middle" fontSize={1.8} fontStyle="italic" fill="#2F80ED" stroke={PAPER} strokeWidth={0.4} paintOrder="stroke" fontFamily="Georgia, serif">
            You
          </text>
        </g>

        {/* shops */}
        {SAMPLE_SHOPS.map((shop) => (
          <g
            key={shop.id}
            transform={`translate(${shop.position[0]} ${shop.position[1]})`}
            onClick={() => tap(shop.id, shop.position)}
            className="cursor-pointer"
          >
            <circle r={2.1} fill="#FFF8E6" stroke={shop.awning} strokeWidth={0.5} />
            <text textAnchor="middle" dominantBaseline="central" fontSize={2.2}>
              {shop.icon}
            </text>
          </g>
        ))}

        {/* numbered critter stops */}
        {stops.map((stop, i) => (
          <Stop key={stop.id} stop={stop} number={i + 1} selected={stop.id === selectedId} onTap={() => tap(stop.id, stop.position)} />
        ))}
      </svg>

      {/* aged-paper edges */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(ellipse at center, transparent 55%, rgba(120,84,40,0.28) 100%)" }}
      />

      {/* title cartouche */}
      <div className="pointer-events-none absolute right-4 top-4 rounded-lg border-2 border-[#6B5137] bg-[#FBF3DF]/95 px-4 py-2 text-center text-[#4A3826] shadow" style={{ fontFamily: "Georgia, serif" }}>
        <p className="text-base font-bold italic">The Shore Critter Trail</p>
        <p className="text-[11px] tracking-wide">NORTH SHORE · KAMLOOPS</p>
      </div>

      {/* compass */}
      <Compass />

      {/* critter list */}
      <div className="absolute left-4 top-4 flex flex-col items-start gap-2" style={{ fontFamily: "Georgia, serif" }}>
        <button
          onClick={() => setListOpen(!listOpen)}
          aria-expanded={listOpen}
          className="rounded-full border-2 border-[#6B5137] bg-[#FBF3DF] px-4 py-1.5 text-sm font-semibold text-[#4A3826] shadow"
        >
          {collectedCount} of {stops.length} critters found {listOpen ? "▴" : "▾"}
        </button>
        {listOpen && (
          <ol className="w-60 overflow-clip rounded-xl border-2 border-[#6B5137] bg-[#FBF3DF] text-sm text-[#4A3826] shadow-lg">
            {stops.map((s, i) => (
              <li key={s.id}>
                <button onClick={() => tap(s.id, s.position)} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-[#6B5137]/10">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: s.collected ? s.color : "#9C8E7A" }}>
                    {i + 1}
                  </span>
                  <span className="flex-1 font-semibold">{s.collected ? s.critterName : "???"}</span>
                  <span className="text-xs italic">{s.collected ? "found ✓" : s.hint}</span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>

      {/* card for a tapped stop */}
      {selectedStop && (
        <InfoCard onClose={() => setSelectedId(null)} title={`Stop ${stops.indexOf(selectedStop) + 1} · ${selectedStop.collected ? selectedStop.critterName : "???"}`}>
          <p className="text-sm italic">Hint: {selectedStop.hint}</p>
          {selectedStop.collected ? (
            <p className="mt-3 inline-block rounded-full bg-[#F6E3B0] px-3 py-1 text-xs font-semibold text-[#7A5200]">Found ✓</p>
          ) : (
            // DEMO ONLY: stands in for tapping the real NFC tag at the mural
            <button onClick={() => setCollectingId(selectedStop.id)} className="mt-3 block w-full rounded-full bg-[#6B5137] px-4 py-2 text-sm font-semibold text-[#FBF3DF]">
              Tap the tag (demo)
            </button>
          )}
        </InfoCard>
      )}
      {selectedShop && (
        <InfoCard onClose={() => setSelectedId(null)} title={`${selectedShop.icon} ${selectedShop.type}`}>
          <p className="text-sm italic">Sample shop · real names appear once businesses sign up</p>
          <p className="mt-3 inline-block rounded-full bg-[#F6E3B0] px-3 py-1 text-xs font-semibold text-[#7A5200]">Perk: {selectedShop.perk}</p>
        </InfoCard>
      )}

      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="absolute bottom-1 right-2 rounded bg-[#FBF3DF]/80 px-1.5 text-[10px] text-[#6B5137]">
        {MAP_CREDIT}
      </a>

      {collectingStop && (
        <CollectCard spot={collectingStop} number={stops.indexOf(collectingStop) + 1} total={stops.length} onDone={finishCollecting} />
      )}

      <style>{`
        .trail-march { animation: march 1.6s linear infinite; }
        @keyframes march { to { stroke-dashoffset: -2.5; } }
        .you-pulse { animation: pulse 2s ease-out infinite; transform-box: fill-box; transform-origin: center; }
        @keyframes pulse { from { transform: scale(0.4); opacity: 0.5; } to { transform: scale(1.4); opacity: 0; } }
        .stop-bob { animation: bob 2.4s ease-in-out infinite; }
        @keyframes bob { 50% { transform: translateY(-0.6px); } }
      `}</style>
    </div>
  );
}

// ---------- the paper map underneath (drawn once, never changes) ----------
const BaseMap = memo(function BaseMap() {
  const d = useMemo(() => buildMapDrawing(), []);
  return (
    <g>
      <defs>
        {/* little wave marks on the river */}
        <pattern id="waves" width="6" height="4" patternUnits="userSpaceOnUse">
          <path d="M0 2 q1.5 -1.2 3 0 t3 0" fill="none" stroke="#6FA7BC" strokeWidth="0.25" opacity="0.7" />
        </pattern>
        {/* tiny tree doodles in the parks */}
        <pattern id="trees" width="4" height="4" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="0.55" fill="#8DB36A" stroke="#5E7F45" strokeWidth="0.12" />
          <circle cx="3" cy="3" r="0.45" fill="#8DB36A" stroke="#5E7F45" strokeWidth="0.12" />
        </pattern>
        {/* paper grain */}
        <pattern id="grain" width="7" height="7" patternUnits="userSpaceOnUse">
          <circle cx="1.2" cy="2.1" r="0.12" fill="#C9B48A" opacity="0.5" />
          <circle cx="4.6" cy="5.3" r="0.1" fill="#C9B48A" opacity="0.45" />
          <circle cx="5.9" cy="1.1" r="0.08" fill="#C9B48A" opacity="0.4" />
        </pattern>
      </defs>

      <rect x={-400} y={-400} width={800} height={800} fill={PAPER} />
      <rect x={-400} y={-400} width={800} height={800} fill="url(#grain)" />

      {/* river: colour, wave marks, inked shoreline */}
      <path d={d.water} fill="#BCD9DE" fillRule="evenodd" />
      <path d={d.water} fill="url(#waves)" fillRule="evenodd" />
      <path d={d.water} fill="none" stroke="#5E8FA3" strokeWidth={0.35} />

      {/* parks */}
      <path d={d.parks} fill="#CFDDA6" fillRule="evenodd" />
      <path d={d.parks} fill="url(#trees)" fillRule="evenodd" opacity={0.8} />
      <path d={d.parks} fill="none" stroke="#7E9A5A" strokeWidth={0.2} strokeDasharray="0.6 0.4" />

      {/* buildings: soft blocks with a thin ink line */}
      <path d={d.buildings} fill="#E7D3AE" stroke="#A88A63" strokeWidth={0.08} />

      {/* roads: an ink outline underneath, cream road on top */}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={d.path} stroke="#A88A63" strokeWidth={0.18} strokeDasharray="0.5 0.5" />
        <path d={d.service} stroke={INK} strokeWidth={0.75} opacity={0.6} />
        <path d={d.street} stroke={INK} strokeWidth={1.15} />
        <path d={d.major} stroke={INK} strokeWidth={1.9} />
        <path d={d.service} stroke="#F8EFD8" strokeWidth={0.5} />
        <path d={d.street} stroke="#FBF5E4" strokeWidth={0.85} />
        <path d={d.major} stroke="#F6E2B3" strokeWidth={1.5} />
      </g>

      {/* the real mapped trees */}
      <g fill="#8DB36A" stroke="#5E7F45" strokeWidth={0.12}>
        {d.trees.map(([x, z], i) => (
          <circle key={i} cx={x} cy={z} r={0.55} />
        ))}
      </g>

      {/* place names in a hand-lettered style */}
      <g fontFamily="Georgia, 'Times New Roman', serif" textAnchor="middle" pointerEvents="none">
        {LABELS.map((l) => (
          <text
            key={l.text}
            x={l.position[0]}
            y={l.position[1]}
            fontSize={l.kind === "water" ? 4.2 : l.kind === "park" ? 2.6 : 2.4}
            fontStyle="italic"
            fontWeight={l.kind === "road" ? 600 : 400}
            letterSpacing={l.kind === "water" ? 0.6 : 0.1}
            fill={l.kind === "water" ? "#3E7287" : l.kind === "park" ? "#4F6B34" : INK}
            stroke={PAPER}
            strokeWidth={0.5}
            paintOrder="stroke"
          >
            {l.text}
          </text>
        ))}
      </g>
    </g>
  );
});

// ---------- one numbered critter stop ----------
function Stop({ stop, number, selected, onTap }: { stop: MuralSpot; number: number; selected: boolean; onTap: () => void }) {
  const [x, z] = stop.position;
  const found = stop.collected;
  const body = found ? stop.color : "#A99B85";
  const belly = found ? stop.bellyColor : "#C8BCA8";
  const s = selected ? 1.25 : 1;
  return (
    <g transform={`translate(${x} ${z}) scale(${s})`} onClick={onTap} className="cursor-pointer">
      {/* ground shadow + pin stem */}
      <ellipse cy={0.4} rx={2.4} ry={0.8} fill="#6B5137" opacity={0.25} />
      <path d="M0 0 L-1 -3 L1 -3 Z" fill={INK} />
      <g className="stop-bob">
        {/* badge */}
        <circle cy={-6.2} r={4} fill={found ? "#FFF4D6" : "#F1E7D2"} stroke={found ? "#D9A441" : INK} strokeWidth={found ? 0.7 : 0.45} strokeDasharray={found ? undefined : "0.8 0.5"} />
        {/* critter face: ears, head, belly patch, eyes */}
        <g transform="translate(0 -6.2)">
          <path d="M-2.2 -1.4 L-1.6 -3.4 L-0.7 -1.9 Z" fill={body} stroke={INK} strokeWidth={0.15} />
          <path d="M2.2 -1.4 L1.6 -3.4 L0.7 -1.9 Z" fill={body} stroke={INK} strokeWidth={0.15} />
          <ellipse rx={2.5} ry={2.2} fill={body} stroke={INK} strokeWidth={0.18} />
          <ellipse cy={0.9} rx={1.4} ry={1} fill={belly} />
          {found ? (
            <>
              <circle cx={-0.85} cy={-0.3} r={0.42} fill="#2A2018" />
              <circle cx={0.85} cy={-0.3} r={0.42} fill="#2A2018" />
              <circle cx={-0.72} cy={-0.45} r={0.13} fill="#fff" />
              <circle cx={0.98} cy={-0.45} r={0.13} fill="#fff" />
              <path d="M-0.45 0.55 q0.45 0.4 0.9 0" fill="none" stroke="#2A2018" strokeWidth={0.15} strokeLinecap="round" />
            </>
          ) : (
            <text textAnchor="middle" dominantBaseline="central" y={-0.1} fontSize={2.6} fontWeight={700} fill="#F7F0E0" fontFamily="Georgia, serif">
              ?
            </text>
          )}
        </g>
        {/* stop number */}
        <circle cx={3} cy={-9.2} r={1.25} fill={found ? "#D9A441" : TRAIL_RED} stroke="#FFF8E6" strokeWidth={0.3} />
        <text x={3} y={-9.15} textAnchor="middle" dominantBaseline="central" fontSize={1.5} fontWeight={700} fill="#fff" fontFamily="Georgia, serif">
          {number}
        </text>
      </g>
      {/* name banner */}
      <text y={2.6} textAnchor="middle" fontSize={1.9} fontWeight={700} fontStyle="italic" fill={INK} stroke={PAPER} strokeWidth={0.5} paintOrder="stroke" fontFamily="Georgia, serif">
        {found ? stop.critterName : "???"}
      </text>
    </g>
  );
}

function Compass() {
  return (
    <svg className="pointer-events-none absolute bottom-8 right-4 h-20 w-20" viewBox="-12 -12 24 24" aria-hidden>
      <circle r={10} fill="#FBF3DF" stroke={INK} strokeWidth={0.5} opacity={0.9} />
      <circle r={8.3} fill="none" stroke={INK} strokeWidth={0.2} strokeDasharray="0.6 0.6" />
      <path d="M0 -8 L1.6 0 L0 8 L-1.6 0 Z" fill="#E7D3AE" stroke={INK} strokeWidth={0.3} />
      <path d="M0 -8 L1.6 0 L-1.6 0 Z" fill={TRAIL_RED} />
      <path d="M-8 0 L0 1.2 L8 0 L0 -1.2 Z" fill="#E7D3AE" stroke={INK} strokeWidth={0.25} opacity={0.8} />
      <text y={-9.6} textAnchor="middle" fontSize={3} fontWeight={700} fill={INK} fontFamily="Georgia, serif" dominantBaseline="auto">
        N
      </text>
    </svg>
  );
}

function InfoCard({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div
      className="absolute inset-x-4 bottom-6 mx-auto max-w-sm rounded-xl border-2 border-[#6B5137] bg-[#FBF3DF] p-4 text-[#4A3826] shadow-lg"
      style={{ fontFamily: "Georgia, serif" }}
    >
      <div className="flex items-start justify-between gap-4">
        <p className="text-lg font-bold italic">{title}</p>
        <button onClick={onClose} className="rounded-full px-2 text-xl leading-none hover:bg-black/5" aria-label="Close">
          ×
        </button>
      </div>
      {children}
    </div>
  );
}
