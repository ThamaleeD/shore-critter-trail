"use client";

// The moment you scan a mural's tag: the critter pops out and dances!
//
// The show, step by step (seconds):
//  0.0  the mural pops up out of the floor like a pop-up book page
//  0.8  it rumbles and glows… something's inside
//  2.1  POP! the page folds open, the critter bursts out with confetti and sparkles
//  3.0  it lands with a squish
//  3.2  it starts its dance (and keeps dancing); in winter, big snowflakes drift down around it
//
// The background follows the season (Kamloops summer or winter wonderland), with a button to switch.

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, Sparkles } from "@react-three/drei";
import { AgXToneMapping, CanvasTexture, DoubleSide, MathUtils, SRGBColorSpace, type Group, type Mesh, type MeshBasicMaterial } from "three";
import { CHARACTERS } from "../critters/characters";
import Critter from "../Critter";
import Confetti from "./Confetti";
import { FurOn } from "../critters/fur";
import { Backdrop, FloatingFlakes, SEASONS, seasonForToday, type Season } from "./seasons";
import type { MuralSpot } from "@/lib/trail-data";

// Dance-move name bubbles ("Splat! Splat!") are switched off for the plain look; they can come back with a theme.
const SHOW_MOVE_NAMES = false;

const RUMBLE_START = 0.8;
const BURST = 2.1;
const LAND = 3.0;
const DANCE_START = 3.2;

// the mural: a painted wall panel in the critter's colours, with its shape hiding behind a "?"
function paintMural(spot: MuralSpot) {
  const c = document.createElement("canvas");
  c.width = 384;
  c.height = 480;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 480);
  g.addColorStop(0, spot.bellyColor);
  g.addColorStop(1, spot.color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 384, 480);
  // painted brush swirls
  ctx.globalAlpha = 0.25;
  for (let i = 0; i < 14; i++) {
    ctx.strokeStyle = i % 2 ? "#ffffff" : spot.color;
    ctx.lineWidth = 10 + (i % 4) * 6;
    ctx.beginPath();
    ctx.arc(192 + Math.sin(i * 2.3) * 140, 240 + Math.cos(i * 1.7) * 200, 40 + i * 9, i, i + 2.2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // critter silhouette
  ctx.fillStyle = "rgba(40,30,25,0.35)";
  ctx.beginPath();
  ctx.moveTo(120, 200);
  ctx.lineTo(135, 120);
  ctx.lineTo(170, 175);
  ctx.lineTo(214, 175);
  ctx.lineTo(249, 120);
  ctx.lineTo(264, 200);
  ctx.bezierCurveTo(330, 260, 310, 400, 192, 405);
  ctx.bezierCurveTo(74, 400, 54, 260, 120, 200);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 120px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("?", 192, 300);
  // frame
  ctx.strokeStyle = "#6B5137";
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, 366, 462);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

const easeOutBack = (x: number) => 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2);

type ShowProps = { spot: MuralSpot; season: Season; onStage: (stage: "rumble" | "pop" | "dance") => void; onMove: (move: string) => void };

function Show({ spot, season, onStage, onMove }: ShowProps) {
  const theme = SEASONS[season];
  const mural = useRef<Group>(null);
  const flyer = useRef<Group>(null);
  const glow = useRef<Mesh>(null);
  const start = useRef<number | null>(null);
  const stage = useRef<"intro" | "rumble" | "pop" | "dance">("intro");
  const [confetti, setConfetti] = useState(0);
  const [dancing, setDancing] = useState(false);
  const [sparkle, setSparkle] = useState(false);
  const muralTexture = useMemo(() => paintMural(spot), [spot]);

  useFrame(({ clock }) => {
    if (start.current === null) start.current = clock.elapsedTime;
    const t = clock.elapsedTime - start.current;

    // --- stage changes (each happens once) ---
    if (t > RUMBLE_START && stage.current === "intro") {
      stage.current = "rumble";
      onStage("rumble");
    }
    if (t > BURST && stage.current === "rumble") {
      stage.current = "pop";
      setConfetti(1);
      setSparkle(true);
      onStage("pop");
    }
    if (t > DANCE_START && stage.current === "pop") {
      stage.current = "dance";
      setDancing(true);
      onStage("dance");
    }

    // --- the mural page ---
    if (mural.current) {
      let fold = -Math.PI / 2; // flat on the floor
      if (t < BURST) fold = -Math.PI / 2 + Math.min(1, easeOutBack(Math.min(1, t / 0.7))) * (Math.PI / 2); // pops up
      else fold = MathUtils.lerp(0, -Math.PI / 2 - 0.02, Math.min(1, (t - BURST) / 0.35)); // folds back down
      mural.current.rotation.x = fold;
      // rumble: shake harder and harder
      const shake = t > RUMBLE_START && t < BURST ? (t - RUMBLE_START) / (BURST - RUMBLE_START) : 0;
      mural.current.position.x = Math.sin(t * 60) * 0.06 * shake;
      mural.current.rotation.z = Math.sin(t * 47) * 0.03 * shake;
    }
    if (glow.current) {
      const shake = t > RUMBLE_START && t < BURST ? (t - RUMBLE_START) / (BURST - RUMBLE_START) : 0;
      const s = 1 + shake * 1.2 + Math.sin(t * 20) * 0.05 * shake;
      glow.current.scale.setScalar(t < BURST ? s : Math.max(0, s * (1 - (t - BURST) * 3)));
      (glow.current.material as MeshBasicMaterial).opacity = t < BURST ? shake * 0.8 : Math.max(0, 0.8 - (t - BURST) * 3);
    }

    // --- the critter bursting out ---
    if (flyer.current) {
      if (t < BURST) {
        flyer.current.scale.setScalar(0.0001);
      } else if (t < LAND) {
        const p = (t - BURST) / (LAND - BURST);
        flyer.current.scale.setScalar(Math.max(0.0001, easeOutBack(Math.min(1, p * 1.6))));
        flyer.current.position.set(0, 1.4 + Math.sin(p * Math.PI) * 2.4 - p * 1.4, MathUtils.lerp(-0.4, 0.8, p)); // arc up and towards you
        flyer.current.rotation.set(0, p * Math.PI * 4, 0); // spinning
      } else {
        // land with a squish that settles
        const p = t - LAND;
        const squish = Math.exp(-7 * p) * Math.cos(16 * p) * 0.25;
        flyer.current.position.set(0, 0, 0.8);
        flyer.current.rotation.set(0, 0, 0);
        flyer.current.scale.set(1 + squish * 0.5, 1 - squish, 1 + squish * 0.5);
      }
    }
  });

  return (
    <>
      <Backdrop season={season} />
      {dancing && season === "winter" && <FloatingFlakes />}


      {/* the mural page, hinged at its bottom edge so it can pop up and fold down */}
      <group ref={mural} position={[0, 0, -0.4]}>
        <mesh position={[0, 1.45, 0]} castShadow>
          <boxGeometry args={[2.3, 2.9, 0.06]} />
          <meshStandardMaterial color="#E9DCC0" />
        </mesh>
        <mesh position={[0, 1.45, 0.035]}>
          <planeGeometry args={[2.2, 2.8]} />
          <meshStandardMaterial map={muralTexture} side={DoubleSide} />
        </mesh>
        {/* glow from inside the mural */}
        <mesh ref={glow} position={[0, 1.45, 0.1]}>
          <circleGeometry args={[1.1, 48]} />
          <meshBasicMaterial color="#FFF1B8" transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>

      {/* the critter */}
      <group ref={flyer} scale={0.0001}>
        <FurOn on>
          <Critter character={spot.character} color={spot.color} bellyColor={spot.bellyColor} lookAround={false} dancing={dancing} onMove={onMove} />
        </FurOn>
      </group>

      {/* paper stage on the floor */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.01, 0]} receiveShadow>
        <circleGeometry args={[3.4, 64]} />
        <meshStandardMaterial color={theme.stage} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, 0]}>
        <ringGeometry args={[3.3, 3.5, 64]} />
        <meshBasicMaterial color={theme.ring} />
      </mesh>
      <ContactShadows position={[0, 0.01, 0]} opacity={0.45} scale={8} blur={2.2} far={4} />

      <group position={[0, 1.6, 0.6]}>
        <Confetti burst={confetti} />
      </group>
      {sparkle && <Sparkles count={60} scale={[5, 4, 2]} position={[0, 1.8, 0.5]} size={4} speed={0.6} color="#FFE08A" />}
      <Sparkles count={20} scale={[3, 3, 1]} position={[0, 1.5, -0.2]} size={2} speed={0.3} color="#ffffff" />
    </>
  );
}

type Props = { spot: MuralSpot; number: number; total: number; onDone: () => void };

export default function PopOutReveal({ spot, number, total, onDone }: Props) {
  const [stage, setStage] = useState<"intro" | "rumble" | "pop" | "dance">("intro");
  const [run, setRun] = useState(0); // bump to replay the show
  const [season, setSeason] = useState<Season>(seasonForToday);
  const [move, setMove] = useState<{ name: string; n: number } | null>(null);
  const theme = SEASONS[season];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && stage === "dance") onDone();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stage, onDone]);

  const caption = stage === "intro" ? "Tag scanned!" : stage === "rumble" ? "Something's stirring in the mural…" : "";

  return (
    <div className="absolute inset-0 z-30 flex flex-col" style={{ background: theme.background }} role="dialog" aria-label="A critter pops out of the mural">
      {/* switch season */}
      <button
        onClick={() => setSeason((s) => (s === "summer" ? "winter" : "summer"))}
        className="absolute right-3 top-3 z-10 rounded-full bg-white/85 px-3 py-1.5 text-xs font-semibold text-[#3B2A1A] shadow"
        aria-label={`Switch to ${season === "summer" ? SEASONS.winter.label : SEASONS.summer.label}`}
      >
        {SEASONS[season === "summer" ? "winter" : "summer"].icon} {SEASONS[season === "summer" ? "winter" : "summer"].label}
      </button>
      <div className="px-6 pt-8 text-center" style={{ fontFamily: "Georgia, serif", color: theme.text, textShadow: `0 1px 8px ${theme.glow}` }}>
        <p className={`h-5 text-sm italic opacity-80 transition-opacity duration-300 ${caption ? "opacity-100" : "opacity-0"}`}>{caption}</p>
        <h2 className={`text-3xl font-bold italic transition-all duration-700 ${stage === "pop" || stage === "dance" ? "translate-y-0 scale-100 opacity-100" : "translate-y-3 scale-90 opacity-0"}`}>
          {spot.critterName} popped out!
        </h2>
      </div>

      <div className="relative flex-1">
        {/* the move bubble: pops in each time the critter starts a new move */}
        {SHOW_MOVE_NAMES && stage === "dance" && move && (
          <div key={move.n} className="move-pop pointer-events-none absolute left-1/2 top-3 z-10 -translate-x-1/2 whitespace-nowrap rounded-full border-4 border-white bg-[#FF5C93] px-5 py-2 text-xl font-extrabold text-white shadow-xl" style={{ fontFamily: "Georgia, serif" }}>
            {move.name}
          </div>
        )}
        <Canvas key={run} shadows camera={{ position: [0, 2.2, 7.6], fov: 38 }} dpr={[1, 2]} onCreated={({ camera, gl }) => {
            camera.lookAt(0, 1.4, 0);
            gl.toneMapping = AgXToneMapping; // softer, more natural colours (like film)
          }}>
          <ambientLight intensity={0.5} />
          <directionalLight position={[3, 6, 5]} intensity={1.7} castShadow shadow-mapSize={[1024, 1024]} />
          <directionalLight position={[-4, 3, -2]} intensity={0.7} color="#FFE6C7" />
          {/* back light: makes the fur's edges glow, which is what makes fur read as fur */}
          <directionalLight position={[1, 4, -6]} intensity={2.6} color="#FFF3DC" />
          <Environment resolution={256}>
            <Lightformer form="rect" intensity={3} position={[0, 4, 5]} scale={[8, 4, 1]} />
            <Lightformer form="ring" intensity={2} position={[4, 2, 3]} scale={2} />
          </Environment>
          <Show spot={spot} season={season} onStage={setStage} onMove={(name) => setMove((m) => ({ name, n: (m?.n ?? 0) + 1 }))} />
        </Canvas>
      </div>

      <div className={`flex flex-col items-center gap-3 px-6 pb-8 transition-opacity duration-700 ${stage === "dance" ? "opacity-100" : "pointer-events-none opacity-0"}`} style={{ fontFamily: "Georgia, serif" }}>
        <p className="rounded-2xl bg-white/80 px-4 py-1.5 text-center text-sm italic text-[#3B2A1A]">
          {stage === "dance" ? (
            <>
              Now doing the <b>{CHARACTERS[spot.character].dance.name}</b><br />
              Critter {number} of {total}{spot.business ? <> · found at {spot.business}</> : null}
            </>
          ) : null}
        </p>
        <div className="flex gap-3">
          <button
            onClick={() => {
              setStage("intro");
              setRun((r) => r + 1);
            }}
            className="rounded-full border-2 border-white bg-white/85 px-5 py-3 font-semibold text-[#3B2A1A]"
          >
            Replay
          </button>
          <button onClick={onDone} className="rounded-full bg-[#F2B84B] px-6 py-3 font-semibold text-[#2A1F17] shadow-lg">
            Add to passport
          </button>
        </div>
      </div>
    </div>
  );
}
