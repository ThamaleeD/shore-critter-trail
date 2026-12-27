"use client";

// The whole map screen: the 3D North Shore plus the bits on top of it
// (the "collected" counter, follow-me and time-of-day buttons, the map credit,
// and the card that pops up when you tap a critter or a shop).

import { useMemo, useRef, useState } from "react";
import { Canvas, type ThreeEvent } from "@react-three/fiber";
import { Vector3 } from "three";
import { MapControls } from "@react-three/drei";
import MapWorld from "./MapWorld";
import SpotMarker from "./SpotMarker";
import ShopMarker, { SHOP_HEIGHT } from "./ShopMarker";
import PlayerMarker from "./PlayerMarker";
import Traffic from "./Traffic";
import CloudShadows from "./CloudShadows";
import LabelProjector, { type LabelAnchor } from "./LabelProjector";
import CameraRig from "./CameraRig";
import DayNight from "./DayNight";
import People from "./People";
import Birds from "./Birds";
import { currentLocalHour, sky } from "./sky";
import { player } from "./player";
import CollectCard from "../collect/CollectCard";
import { SAMPLE_PLAYER_POSITION, SAMPLE_SHOPS, SAMPLE_SPOTS } from "@/lib/trail-data";
import { LABELS, MAP_CREDIT, type Pt } from "@/lib/north-shore-map";

export default function TrailMap() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // which critters you've collected (for now kept in memory; later saved to your account)
  const [collectedIds, setCollectedIds] = useState(() => new Set(SAMPLE_SPOTS.filter((s) => s.collected).map((s) => s.id)));
  const [collectingId, setCollectingId] = useState<string | null>(null); // the card-flip is showing
  const spots = useMemo(() => SAMPLE_SPOTS.map((s) => ({ ...s, collected: collectedIds.has(s.id) })), [collectedIds]);
  const shops = SAMPLE_SHOPS;
  const [following, setFollowing] = useState(false);
  // time of day: null = follow the real clock, otherwise a chosen hour (to preview day and night)
  const [previewHour, setPreviewHour] = useState<number | null>(null);
  const [listOpen, setListOpen] = useState(false); // the "Critters" list

  const selectedSpot = spots.find((s) => s.id === selectedId) ?? null;
  const selectedShop = shops.find((s) => s.id === selectedId) ?? null;
  const focus = selectedSpot?.position ?? selectedShop?.position ?? null;
  const collectedCount = spots.filter((s) => s.collected).length;
  const collectingSpot = spots.find((s) => s.id === collectingId) ?? null;

  function finishCollecting() {
    if (!collectingId) return;
    const id = collectingId;
    setCollectedIds((prev) => new Set(prev).add(id));
    setCollectingId(null);
  }

  function toggleFollow() {
    player.following = !following;
    setFollowing(!following);
    if (!following) setSelectedId(null);
  }

  function chooseHour(hour: number | null) {
    setPreviewHour(hour);
    sky.live = hour === null;
    if (hour !== null) sky.hour = hour;
  }

  // tap the ground (not a drag) → walk there.
  // Critters and shops "catch" their own taps first, so tapping them never walks you there.
  function onGroundClick(e: ThreeEvent<MouseEvent>) {
    if (e.delta > 6) return; // the finger moved: that was a drag, not a tap
    player.target = new Vector3(e.point.x, 0, e.point.z);
  }

  // places where no houses should be built
  const keepClear = useMemo<Pt[]>(
    () => [...SAMPLE_SPOTS.map((s) => s.position), ...shops.map((s) => s.position), SAMPLE_PLAYER_POSITION],
    [shops],
  );

  // floating name tags: street/river/park names, one for each shop, and one under each critter
  const tagElements = useRef(new Map<string, HTMLElement>());
  const anchors = useMemo<LabelAnchor[]>(
    () => [
      ...LABELS.map((l) => ({ id: `label-${l.text}`, position: [l.position[0], 0.2, l.position[1]] as [number, number, number] })),
      ...shops.map((s) => ({ id: `shop-${s.id}`, position: [s.position[0], SHOP_HEIGHT + 0.9, s.position[1]] as [number, number, number] })),
      ...SAMPLE_SPOTS.map((s) => ({ id: `spot-${s.id}`, position: [s.position[0], 0, s.position[1]] as [number, number, number] })),
    ],
    [shops],
  );
  const registerTag = (id: string) => (el: HTMLElement | null) => {
    if (el) tagElements.current.set(id, el);
    else tagElements.current.delete(id);
  };

  return (
    <div className="relative h-full w-full overflow-clip">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 190, 10], fov: 45, near: 0.5, far: 600 }}
        onPointerMissed={() => setSelectedId(null)} // tap empty sky → close the card
      >
        <DayNight />

        {/* an invisible "floor" that catches taps on the ground */}
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.1, 0]} visible={false} onClick={onGroundClick}>
          <planeGeometry args={[400, 400]} />
          <meshBasicMaterial />
        </mesh>

        <MapWorld keepClear={keepClear} />
        <Traffic />
        <CloudShadows />
        <People />
        <Birds />
        <LabelProjector anchors={anchors} elements={tagElements} />
        <PlayerMarker />
        {shops.map((shop) => (
          <ShopMarker key={shop.id} shop={shop} onSelect={setSelectedId} />
        ))}
        {spots.map((spot) => (
          <SpotMarker key={spot.id} spot={spot} selected={spot.id === selectedId} onSelect={setSelectedId} />
        ))}

        {/* drag to move, scroll/pinch to zoom, right-drag or two fingers to tilt and turn */}
        <MapControls
          makeDefault
          minDistance={8}
          maxDistance={160}
          minPolarAngle={0.2}
          maxPolarAngle={1.15}
          screenSpacePanning={false}
        />
        <CameraRig focus={focus} />
      </Canvas>

      {/* floating name tags (moved into place every frame by LabelProjector) */}
      <div className="pointer-events-none absolute inset-0 overflow-clip">
        {LABELS.map((l) => (
          <div
            key={l.text}
            ref={registerTag(`label-${l.text}`)}
            className={`absolute left-0 top-0 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${
              l.kind === "road" ? "bg-white/85 text-[#4A5A52]" : l.kind === "water" ? "italic text-[#2F6F93]" : "text-[#2E6B3A]"
            }`}
          >
            {l.text}
          </div>
        ))}
        {spots.map((s) => (
          <div key={s.id} ref={registerTag(`spot-${s.id}`)} className="absolute left-0 top-0">
            <button
              onClick={() => setSelectedId(s.id)}
              className={`pointer-events-auto relative top-8 flex items-center gap-1 whitespace-nowrap rounded-full border-2 px-3 py-1 text-sm font-bold shadow-md ${
                s.collected ? "border-[#F2B84B] bg-[#FFF6DF] text-[#8A5A00]" : "border-[#7FD1C7] bg-white text-[#1E6B60]"
              }`}
            >
              <span aria-hidden>{s.collected ? "★" : "🐾"}</span> {s.collected ? s.critterName : "???"}
            </button>
          </div>
        ))}
        {shops.map((s) => (
          <button
            key={s.id}
            ref={registerTag(`shop-${s.id}`)}
            onClick={() => setSelectedId(s.id)}
            className={`pointer-events-auto absolute left-0 top-0 flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-1 text-sm font-medium shadow ${
              s.id === selectedId ? "bg-[#1F3B2C] text-white" : "bg-white text-[#1F3B2C]"
            }`}
          >
            <span aria-hidden>{s.icon}</span> {s.type}
          </button>
        ))}
      </div>

      {/* collected counter: tap it to list every critter and fly to one */}
      <div className="absolute left-4 top-4 flex flex-col items-start gap-2">
        <button
          onClick={() => setListOpen(!listOpen)}
          aria-expanded={listOpen}
          className="rounded-full bg-white/90 px-4 py-2 text-sm font-medium text-[#1F3B2C] shadow"
        >
          🐾 {collectedCount} of {spots.length} critters collected {listOpen ? "▴" : "▾"}
        </button>
        {listOpen && (
          <ul className="w-56 overflow-clip rounded-2xl bg-white/95 text-sm text-[#1F3B2C] shadow-lg">
            {spots.map((s) => (
              <li key={s.id}>
                <button
                  onClick={() => {
                    setSelectedId(s.id);
                    setListOpen(false);
                    player.following = false;
                    setFollowing(false);
                  }}
                  className="flex w-full items-center gap-2 px-4 py-2 text-left hover:bg-black/5"
                >
                  <span className="h-3 w-3 rounded-full" style={{ background: s.collected ? s.color : "#9AA5A0" }} aria-hidden />
                  <span className="flex-1 font-medium">{s.collected ? s.critterName : "???"}</span>
                  <span className="text-xs text-[#4A6656]">{s.collected ? "Found ✓" : "Go →"}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* follow me + time of day */}
      <div className="absolute right-4 top-4 flex flex-col items-end gap-2">
        <button
          onClick={toggleFollow}
          className={`rounded-full px-4 py-2 text-sm font-medium shadow ${following ? "bg-[#2F80ED] text-white" : "bg-white/90 text-[#1F3B2C]"}`}
          aria-pressed={following}
        >
          {following ? "Following you" : "Follow me"}
        </button>
        <div className="flex items-center gap-2 rounded-full bg-white/90 px-3 py-1.5 text-xs font-medium text-[#1F3B2C] shadow">
          <span aria-hidden>{(previewHour ?? currentLocalHour()) >= 6.5 && (previewHour ?? currentLocalHour()) < 19 ? "☀️" : "🌙"}</span>
          <input
            type="range"
            min={0}
            max={24}
            step={0.25}
            value={previewHour ?? 12}
            onChange={(e) => chooseHour(Number(e.target.value))}
            aria-label="Preview time of day"
            className="w-24 accent-[#1F3B2C]"
          />
          <button onClick={() => chooseHour(null)} className={`rounded-full px-2 py-0.5 ${previewHour === null ? "bg-[#1F3B2C] text-white" : ""}`}>
            Now
          </button>
        </div>
      </div>

      {/* hint */}
      {!selectedSpot && !selectedShop && (
        <p className="pointer-events-none absolute bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white/80 px-3 py-1 text-xs font-medium text-[#1F3B2C]">
          Tap the ground to walk there · tap a critter or shop to see it
        </p>
      )}

      {/* map data credit (required by OpenStreetMap's licence) */}
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
        className="absolute bottom-1 right-2 rounded bg-white/75 px-1.5 text-[10px] text-[#4A5A52]"
      >
        {MAP_CREDIT}
      </a>

      {/* card for the tapped critter */}
      {selectedSpot && (
        <InfoCard onClose={() => setSelectedId(null)} title={selectedSpot.collected ? selectedSpot.critterName : "???"}>
          <p className="text-sm text-[#4A6656]">Hint: {selectedSpot.hint}</p>
          <p
            className={`mt-3 inline-block rounded-full px-3 py-1 text-xs font-medium ${
              selectedSpot.collected ? "bg-[#FCEFD2] text-[#8A5A00]" : "bg-[#DDF3EF] text-[#1E6B60]"
            }`}
          >
            {selectedSpot.collected ? "Collected ✓" : "Not found yet. Go find the mural and tap the tag!"}
          </p>
          {!selectedSpot.collected && (
            // DEMO ONLY: stands in for tapping the real NFC tag (the real check happens on the server later)
            <button
              onClick={() => setCollectingId(selectedSpot.id)}
              className="mt-3 block w-full rounded-full bg-[#1F3B2C] px-4 py-2 text-sm font-semibold text-white"
            >
              Tap the tag (demo)
            </button>
          )}
        </InfoCard>
      )}

      {/* card for the tapped shop */}
      {selectedShop && (
        <InfoCard onClose={() => setSelectedId(null)} title={`${selectedShop.icon} ${selectedShop.type}`}>
          <p className="text-sm text-[#4A6656]">Sample shop · real names appear once businesses sign up</p>
          <p className="mt-3 inline-block rounded-full bg-[#FCEFD2] px-3 py-1 text-xs font-medium text-[#8A5A00]">
            Perk: {selectedShop.perk}
          </p>
        </InfoCard>
      )}
      {/* the collect moment */}
      {collectingSpot && (
        <CollectCard
          spot={collectingSpot}
          number={spots.findIndex((x) => x.id === collectingSpot.id) + 1}
          total={spots.length}
          onDone={finishCollecting}
        />
      )}
    </div>
  );
}

function InfoCard({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="absolute inset-x-4 bottom-4 mx-auto max-w-sm rounded-2xl bg-white p-4 text-[#1F3B2C] shadow-lg">
      <div className="flex items-start justify-between gap-4">
        <p className="text-lg font-semibold">{title}</p>
        <button
          onClick={onClose}
          className="rounded-full px-2 text-xl leading-none text-[#4A6656] hover:bg-black/5"
          aria-label="Close"
        >
          ×
        </button>
      </div>
      {children}
    </div>
  );
}
