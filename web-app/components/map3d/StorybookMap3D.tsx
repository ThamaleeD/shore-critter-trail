"use client";

// The trail map as a 3D pop-up storybook: the real North Shore printed on paper,
// with paper buildings and trees popping up, a hopping dotted trail and pop-up critter stops.
// Drag to move, scroll/pinch to zoom, right-drag or two fingers to tilt and turn.
// Map data © OpenStreetMap contributors.

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { MapControls } from "@react-three/drei";
import type { DirectionalLight } from "three";
import type { MapControls as MapControlsImpl } from "three-stdlib";
import StorybookWorld from "./StorybookWorld";
import TrailDots from "./TrailDots";
import PopStop from "./PopStop";
import PopShop from "./PopShop";
import PaperClouds from "./PaperClouds";
import { INK, PAPER } from "./paperTextures";
import CameraRig from "../three/map/CameraRig";
import Birds from "../three/map/Birds";
import LabelProjector, { type LabelAnchor } from "../three/map/LabelProjector";
import PopOutReveal from "../three/collect/PopOutReveal";
import { orderStops } from "../map/mapDrawing";
import { LABELS, MAP_CREDIT, type Pt } from "@/lib/north-shore-map";
import { SAMPLE_PLAYER_POSITION, SAMPLE_SHOPS, SAMPLE_SPOTS, type MuralSpot, type Shop } from "@/lib/trail-data";

const SERIF = "Georgia, 'Times New Roman', serif";
const SKY = "#D6E6EE"; // hazy sky blue at the edges of the map

// sunlight that follows wherever you're looking, so shadows stay crisp
function Sun() {
  const light = useRef<DirectionalLight>(null);
  useFrame((state) => {
    const controls = state.controls as unknown as MapControlsImpl | null;
    if (!light.current || !controls) return;
    const t = controls.target;
    light.current.position.set(t.x + 40, 70, t.z + 25);
    light.current.target.position.copy(t);
    light.current.target.updateMatrixWorld();
  });
  return (
    <directionalLight
      ref={light}
      intensity={1.5}
      color="#FFF4E0"
      castShadow
      shadow-mapSize={[2048, 2048]}
      shadow-camera-left={-70}
      shadow-camera-right={70}
      shadow-camera-top={70}
      shadow-camera-bottom={-70}
      shadow-camera-far={200}
      shadow-bias={-0.0005}
    />
  );
}

// turns the compass needle as you turn the map
function CompassUpdater({ needle }: { needle: React.RefObject<HTMLDivElement | null> }) {
  useFrame((state) => {
    const controls = state.controls as unknown as MapControlsImpl | null;
    if (controls) needle.current?.style.setProperty("transform", `rotate(${(controls.getAzimuthalAngle() * 180) / Math.PI}deg)`);
  });
  return null;
}

// The + / − buttons: smoothly zooms the camera in or out around the point you're looking at.
function ZoomBridge({ request }: { request: { factor: number; key: number } }) {
  const goal = useRef<number | null>(null);
  useEffect(() => {
    if (request.key > 0) goal.current = request.factor;
  }, [request]);
  useFrame((state, delta) => {
    const controls = state.controls as unknown as MapControlsImpl | null;
    if (!controls || goal.current === null) return;
    const offset = state.camera.position.clone().sub(controls.target);
    const len = offset.length();
    const want = Math.min(controls.maxDistance, Math.max(controls.minDistance, len * goal.current));
    const next = len + (want - len) * (1 - Math.exp(-delta * 8));
    state.camera.position.copy(controls.target).add(offset.multiplyScalar(next / len));
    goal.current = Math.abs(next - want) < 0.2 ? null : want / next;
    controls.update();
  });
  return null;
}

// where the opening swoop ends: the middle of all the stops, pulled back far enough to see them all
function trailView(points: [number, number][]): { home: [number, number]; radius: number } | null {
  if (points.length === 0) return null;
  const xs = points.map((p) => p[0]);
  const zs = points.map((p) => p[1]);
  const home: [number, number] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
  const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
  return { home, radius: Math.min(170, Math.max(60, span * 1.25 + 20)) };
}

// Two ways to use the map:
//  - on its own (the /map page): it keeps track of everything itself
//  - embedded in the main app: pass spots/shops/selectedId/onSelect, and the app shows the cards,
//    clues and the collect show itself (the map just draws and reports taps)
type Props = {
  spots?: MuralSpot[];
  shops?: Shop[];
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
};

export default function StorybookMap3D({ spots: spotsProp, shops: shopsProp, selectedId: selectedProp, onSelect }: Props = {}) {
  const embedded = !!onSelect;
  const [ownSelectedId, setSelectedId] = useState<string | null>(null);
  const selectedId = embedded ? (selectedProp ?? null) : ownSelectedId;
  const SHOPS = shopsProp ?? SAMPLE_SHOPS;
  const [collectedIds, setCollectedIds] = useState(() => new Set(SAMPLE_SPOTS.filter((s) => s.collected).map((s) => s.id)));
  const [collectingId, setCollectingId] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(false);

  const stops = useMemo(
    () => (spotsProp ? orderStops(spotsProp, SAMPLE_PLAYER_POSITION) : orderStops(SAMPLE_SPOTS, SAMPLE_PLAYER_POSITION).map((s) => ({ ...s, collected: collectedIds.has(s.id) }))),
    [collectedIds, spotsProp],
  );
  const trailPoints = useMemo(() => stops.map((s) => s.position), [stops]);
  const view = useMemo(() => trailView(trailPoints), [trailPoints]);
  const [homeKey, setHomeKey] = useState(0);
  const [zoomRequest, setZoomRequest] = useState({ factor: 1, key: 0 });
  const zoom = (factor: number) => setZoomRequest((r) => ({ factor, key: r.key + 1 }));
  const selectedStop = stops.find((s) => s.id === selectedId) ?? null;
  const selectedShop = SHOPS.find((s) => s.id === selectedId) ?? null;
  const collectingStop = stops.find((s) => s.id === collectingId) ?? null;
  const collectedCount = stops.filter((s) => s.collected).length;
  const focus = selectedStop?.position ?? selectedShop?.position ?? null;

  // buildings and trees stay out of these spots (worked out once, so the town isn't rebuilt on every change)
  const [keepClear] = useState<Pt[]>(() => [...(spotsProp ?? SAMPLE_SPOTS).map((s) => s.position), ...SHOPS.map((s) => s.position)]);

  // place names and critter names float over the map as paper labels
  const tagElements = useRef(new Map<string, HTMLElement>());
  const anchors = useMemo<LabelAnchor[]>(
    () => [
      ...LABELS.map((l) => ({ id: `label-${l.text}`, position: [l.position[0], 0.3, l.position[1]] as [number, number, number] })),
      ...stops.map((s) => ({ id: `spot-${s.id}`, position: [s.position[0], 0, s.position[1]] as [number, number, number] })),
    ],
    [stops],
  );
  const registerTag = (id: string) => (el: HTMLElement | null) => {
    if (el) tagElements.current.set(id, el);
    else tagElements.current.delete(id);
  };
  const needle = useRef<HTMLDivElement>(null);

  function finishCollecting() {
    if (!collectingId) return;
    const id = collectingId;
    setCollectedIds((prev) => new Set(prev).add(id));
    setCollectingId(null);
  }
  function choose(id: string | null) {
    if (onSelect) onSelect(id);
    else setSelectedId(id);
    setListOpen(false);
  }

  return (
    <div className="relative h-full w-full overflow-clip select-none" style={{ background: SKY }}>
      <Canvas shadows dpr={[1, 2]} camera={{ position: [0, 190, 10], fov: 42, near: 0.5, far: 700 }} onPointerMissed={() => choose(null)}>
        <color attach="background" args={[SKY]} />
        <fog attach="fog" args={[SKY, 150, 320]} />
        <hemisphereLight args={["#FFFDF6", "#D9C9A3", 1.1]} />
        <Sun />

        <StorybookWorld keepClear={keepClear} />
        <TrailDots points={trailPoints} />
        {SHOPS.map((shop) => (
          <PopShop key={shop.id} shop={shop} selected={shop.id === selectedId} onTap={() => choose(shop.id)} />
        ))}
        {stops.map((stop, i) => (
          <PopStop key={stop.id} stop={stop} number={i + 1} selected={stop.id === selectedId} popDelay={1.4 + i * 0.25} onTap={() => choose(stop.id)} />
        ))}
        <PaperClouds />
        <Birds />
        <LabelProjector anchors={anchors} elements={tagElements} />
        <CompassUpdater needle={needle} />

        <MapControls makeDefault minDistance={12} maxDistance={180} minPolarAngle={0.15} maxPolarAngle={1.1} screenSpacePanning={false} />
        <CameraRig focus={focus} home={view?.home} homeRadius={view?.radius} homeKey={homeKey} />
        <ZoomBridge request={zoomRequest} />
      </Canvas>

      {/* floating paper labels */}
      <div className="pointer-events-none absolute inset-0 overflow-clip" style={{ fontFamily: SERIF }}>
        {LABELS.map((l) => (
          <div
            key={l.text}
            ref={registerTag(`label-${l.text}`)}
            className={`absolute left-0 top-0 whitespace-nowrap italic ${l.kind === "water" ? "text-lg tracking-widest text-[#3E7287]" : l.kind === "park" ? "text-sm text-[#4F6B34]" : "text-sm font-semibold text-[#6B5137]"}`}
            style={{ textShadow: `0 0 3px ${PAPER}, 0 0 3px ${PAPER}, 0 0 6px ${PAPER}` }}
          >
            {l.text}
          </div>
        ))}
        {stops.map((s) => (
          <div key={s.id} ref={registerTag(`spot-${s.id}`)} className="absolute left-0 top-0">
            <button
              onClick={() => choose(s.id)}
              className={`pointer-events-auto relative top-6 whitespace-nowrap rounded-md border-2 px-2 py-0.5 text-sm font-bold italic shadow ${s.collected ? "border-[#D9A441] bg-[#FFF4D6] text-[#7A5200]" : "border-[#6B5137] border-dashed bg-[#FBF3DF] text-[#4A3826]"}`}
            >
              {s.collected ? s.critterName : "???"}
            </button>
          </div>
        ))}
      </div>

      {/* aged-paper edges */}
      <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(ellipse at center, transparent 60%, rgba(40,60,80,0.18) 100%)" }} />

      {/* title */}
      <div className="pointer-events-none absolute right-4 top-4 rounded-lg border-2 border-[#6B5137] bg-[#FBF3DF]/95 px-4 py-2 text-center text-[#4A3826] shadow" style={{ fontFamily: SERIF }}>
        <p className="text-base font-bold italic">The Shore Critter Trail</p>
        <p className="text-[11px] tracking-wide">NORTH SHORE · KAMLOOPS</p>
      </div>

      {/* compass: the needle turns with the map */}
      <div className="pointer-events-none absolute bottom-8 right-4 h-20 w-20 rounded-full border-2 border-[#6B5137] bg-[#FBF3DF]/90 shadow">
        <div ref={needle} className="absolute inset-0">
          <svg viewBox="-12 -12 24 24" className="h-full w-full" aria-hidden>
            <circle r={8.3} fill="none" stroke={INK} strokeWidth={0.2} strokeDasharray="0.6 0.6" />
            <path d="M0 -8 L1.6 0 L0 8 L-1.6 0 Z" fill="#E7D3AE" stroke={INK} strokeWidth={0.3} />
            <path d="M0 -8 L1.6 0 L-1.6 0 Z" fill="#B8432F" />
            <text y={-9.3} textAnchor="middle" fontSize={3} fontWeight={700} fill={INK} fontFamily={SERIF}>
              N
            </text>
          </svg>
        </div>
      </div>

      {/* critter list (the main app has its own panel instead) */}
      <div className={`absolute left-4 top-4 flex-col items-start gap-2 ${embedded ? "hidden" : "flex"}`} style={{ fontFamily: SERIF }}>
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
                <button onClick={() => choose(s.id)} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-[#6B5137]/10">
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

      {/* zoom + "see the whole trail" buttons, big enough for a thumb */}
      <div className="absolute left-3 top-3 flex flex-col overflow-clip rounded-xl border-2 border-[#6B5137] bg-[#FBF3DF] shadow" style={embedded ? undefined : { top: "auto", bottom: "6rem" }}>
        <button type="button" aria-label="Zoom in" onClick={() => zoom(0.6)} className="h-11 w-11 text-2xl font-bold leading-none text-[#4A3826] active:bg-[#6B5137]/15">
          +
        </button>
        <button type="button" aria-label="Zoom out" onClick={() => zoom(1.6)} className="h-11 w-11 border-t border-[#6B5137]/40 text-2xl font-bold leading-none text-[#4A3826] active:bg-[#6B5137]/15">
          −
        </button>
        <button
          type="button"
          aria-label="Show the whole trail"
          title="Show the whole trail"
          onClick={() => {
            choose(null);
            setHomeKey((k) => k + 1);
          }}
          className="flex h-11 w-11 items-center justify-center border-t border-[#6B5137]/40 text-[#4A3826] active:bg-[#6B5137]/15"
        >
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
          </svg>
        </button>
      </div>

      {(embedded || (!selectedStop && !selectedShop)) && (
        <p className="pointer-events-none absolute bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#6B5137]/40 bg-[#FBF3DF]/90 px-3 py-1 text-xs italic text-[#4A3826]" style={{ fontFamily: SERIF }}>
          Drag to move · pinch or +/− to zoom · tap a ?
        </p>
      )}

      {!embedded && selectedStop && (
        <InfoCard onClose={() => setSelectedId(null)} title={`Stop ${stops.indexOf(selectedStop) + 1} · ${selectedStop.collected ? selectedStop.critterName : "???"}`}>
          <p className="text-sm italic">Hint: {selectedStop.hint}</p>
          {selectedStop.collected ? (
            <p className="mt-3 inline-block rounded-full bg-[#F6E3B0] px-3 py-1 text-xs font-semibold text-[#7A5200]">Found ✓</p>
          ) : (
            // DEMO ONLY: stands in for scanning the real tag (NFC or QR code) at the mural
            <button onClick={() => setCollectingId(selectedStop.id)} className="mt-3 block w-full rounded-full bg-[#6B5137] px-4 py-2 text-sm font-semibold text-[#FBF3DF]">
              Scan the tag (demo)
            </button>
          )}
        </InfoCard>
      )}
      {!embedded && selectedShop && (
        <InfoCard onClose={() => setSelectedId(null)} title={`${selectedShop.icon} ${selectedShop.type}`}>
          <p className="text-sm italic">Draft partner · details need the business’s OK before launch</p>
          <p className="mt-3 inline-block rounded-full bg-[#F6E3B0] px-3 py-1 text-xs font-semibold text-[#7A5200]">Perk: {selectedShop.perk}</p>
        </InfoCard>
      )}

      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="absolute bottom-1 right-2 rounded bg-[#FBF3DF]/80 px-1.5 text-[10px] text-[#6B5137]">
        {MAP_CREDIT}
      </a>

      {!embedded && collectingStop && <PopOutReveal spot={collectingStop} number={stops.indexOf(collectingStop) + 1} total={stops.length} onDone={finishCollecting} />}
    </div>
  );
}

function InfoCard({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="absolute inset-x-4 bottom-6 mx-auto max-w-sm rounded-xl border-2 border-[#6B5137] bg-[#FBF3DF] p-4 text-[#4A3826] shadow-lg" style={{ fontFamily: SERIF }}>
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
