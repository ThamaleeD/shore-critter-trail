"use client";

// The "collect moment": a collectible card spins in showing its back,
// flips over to reveal the critter (standing on the card in 3D), with a shine,
// sparkles and confetti. Then you can drag to turn the card and add it to your passport.

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer, OrbitControls, RoundedBox, Sparkles } from "@react-three/drei";
import { MathUtils, ShaderMaterial, type Group, type Mesh } from "three";
import Critter from "../Critter";
import Confetti from "./Confetti";
import { paintCardBack, paintCardFront } from "./cardArt";
import type { MuralSpot } from "@/lib/trail-data";

const CARD_W = 2.4;
const CARD_H = 3.4;
const CARD_DEPTH = 0.06;

// timeline (seconds)
const FLY_IN_END = 0.9;
const FLIP_START = 1.6;
const FLIP_END = 2.3;

const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
const easeOutBack = (x: number) => 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2); // overshoots a little, then settles

// The front face: the painted card, plus a bright band of light that sweeps across it.
const shineVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const shineFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uShine;
  varying vec2 vUv;
  void main() {
    vec4 color = texture2D(uMap, vUv);
    float d = (vUv.x + vUv.y * 0.6) - uShine;
    color.rgb += exp(-d * d * 90.0) * 0.55;
    gl_FragColor = color;
    #include <colorspace_fragment>
  }
`;

type CardSceneProps = {
  spot: MuralSpot;
  number: number;
  total: number;
  onRevealed: () => void;
};

function CardScene({ spot, number, total, onRevealed }: CardSceneProps) {
  const card = useRef<Group>(null);
  const front = useRef<Mesh>(null);
  const startTime = useRef<number | null>(null);
  const revealed = useRef(false);
  const [celebrate, setCelebrate] = useState(0);
  const [burst, setBurst] = useState(0);
  const [sparkle, setSparkle] = useState(false);

  const backTexture = useMemo(() => paintCardBack(), []);
  const frontMaterial = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: shineVertex,
        fragmentShader: shineFragment,
        transparent: true,
        uniforms: {
          uMap: { value: paintCardFront({ name: spot.critterName, hint: spot.hint, color: spot.color, bellyColor: spot.bellyColor, number, total }) },
          uShine: { value: -1 },
        },
      }),
    [spot, number, total],
  );

  useFrame(({ clock }) => {
    if (!card.current) return;
    if (startTime.current === null) startTime.current = clock.elapsedTime;
    const t = clock.elapsedTime - startTime.current;
    const g = card.current;

    if (t < FLY_IN_END) {
      // 1. fly in from far away, spinning, slowing down as it arrives (back side showing at the end)
      const e = easeOutCubic(t / FLY_IN_END);
      g.position.set(0, MathUtils.lerp(-3, 0, e), MathUtils.lerp(-8, 0, e));
      g.rotation.set(0, (1 - e) * Math.PI * 4, 0);
      g.scale.setScalar(MathUtils.lerp(0.2, 1, e));
    } else if (t < FLIP_START) {
      // 2. hover and wobble, as if it's about to open
      const w = (t - FLY_IN_END) / (FLIP_START - FLY_IN_END);
      g.position.set(0, Math.sin(t * 3) * 0.05, 0);
      g.rotation.set(0, Math.sin(w * Math.PI * 6) * 0.12 * w, Math.sin(w * Math.PI * 5) * 0.04);
      g.scale.setScalar(1 + w * 0.05);
    } else if (t < FLIP_END) {
      // 3. flip over to the front
      const f = (t - FLIP_START) / (FLIP_END - FLIP_START);
      g.rotation.set(0, Math.PI * easeOutBack(f), 0);
      g.scale.setScalar(1.05 - 0.05 * f);
      if (!revealed.current && f > 0.35) {
        revealed.current = true;
        setCelebrate(1);
        setBurst(1);
        setSparkle(true);
        onRevealed();
      }
    } else {
      // 4. gently float
      g.position.y = Math.sin(t * 1.4) * 0.06;
      g.rotation.set(Math.sin(t * 0.9) * 0.03, Math.PI + Math.sin(t * 0.7) * 0.08, 0);
    }

    // the shine sweeps across the front just after the flip, then again every few seconds
    if (front.current && t > FLIP_START + 0.3) {
      const cycle = (t - FLIP_START - 0.3) % 4;
      (front.current.material as ShaderMaterial).uniforms.uShine.value = cycle < 1.2 ? MathUtils.lerp(-0.4, 2, cycle / 1.2) : -1;
    }
  });

  return (
    <>
      <group ref={card} scale={0.2} position={[0, -3, -8]}>
        {/* the card's thin gold edge */}
        <RoundedBox args={[CARD_W, CARD_H, CARD_DEPTH]} radius={0.12} smoothness={4}>
          <meshPhysicalMaterial color="#E8C15A" metalness={0.7} roughness={0.25} clearcoat={1} />
        </RoundedBox>
        {/* back (faces you first) */}
        <mesh position={[0, 0, CARD_DEPTH / 2 + 0.002]}>
          <planeGeometry args={[CARD_W - 0.04, CARD_H - 0.04]} />
          <meshStandardMaterial map={backTexture} transparent roughness={0.5} />
        </mesh>
        {/* front (on the other side) */}
        <mesh ref={front} position={[0, 0, -CARD_DEPTH / 2 - 0.002]} rotation-y={Math.PI} material={frontMaterial}>
          <planeGeometry args={[CARD_W - 0.04, CARD_H - 0.04]} />
        </mesh>
        {/* the critter stands in front of the front face, popping out of the card */}
        <group position={[0, -0.75, -0.55]} rotation-y={Math.PI} scale={0.5}>
          <Critter character={spot.character} color={spot.color} bellyColor={spot.bellyColor} celebrate={celebrate} lookAround={false} />
        </group>
      </group>

      {sparkle && <Sparkles count={50} scale={[4, 4.5, 2]} size={5} speed={0.5} color="#FFE9A8" />}
      <Confetti burst={burst} />
    </>
  );
}

type CollectCardProps = {
  spot: MuralSpot;
  number: number;
  total: number;
  onDone: () => void;
};

export default function CollectCard({ spot, number, total, onDone }: CollectCardProps) {
  const [revealed, setRevealed] = useState(false);

  // Escape key closes it (once the card is revealed)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && revealed) onDone();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [revealed, onDone]);

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-[#0E1F17]/85 backdrop-blur-sm" role="dialog" aria-label="New critter collected">
      <div className="px-6 pt-8 text-center text-white">
        <p className={`text-sm text-white/70 transition-opacity duration-500 ${revealed ? "opacity-0" : "opacity-100"}`}>
          Tag tapped! Opening your card…
        </p>
        <h2 className={`text-3xl font-semibold transition-all duration-700 ${revealed ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"}`}>
          You found {spot.critterName}!
        </h2>
      </div>

      <div className="relative flex-1">
        <Canvas camera={{ position: [0, 0.2, 7], fov: 40 }} dpr={[1, 2]}>
          <ambientLight intensity={0.4} />
          <directionalLight position={[3, 4, 5]} intensity={1.6} />
          <directionalLight position={[-4, 2, -3]} intensity={0.8} color="#FFE6C7" />
          <Environment resolution={256}>
            <Lightformer form="rect" intensity={3} position={[0, 4, 5]} scale={[8, 4, 1]} />
            <Lightformer form="rect" intensity={1.5} position={[-5, 1, 2]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} />
            <Lightformer form="ring" intensity={2} position={[4, 2, 3]} scale={2} />
          </Environment>
          <CardScene spot={spot} number={number} total={total} onRevealed={() => setRevealed(true)} />
          {/* once revealed, drag to turn the card around */}
          <OrbitControls enabled={revealed} enableZoom={false} enablePan={false} minPolarAngle={1.1} maxPolarAngle={2} />
        </Canvas>
      </div>

      <div className={`px-6 pb-8 text-center transition-opacity duration-700 ${revealed ? "opacity-100" : "pointer-events-none opacity-0"}`}>
        <p className="mb-3 text-sm text-white/70">Card {number} of {total} · Drag to turn it around</p>
        <button onClick={onDone} className="rounded-full bg-[#F2B84B] px-6 py-3 font-semibold text-[#1F3B2C] shadow-lg">
          Add to passport
        </button>
      </div>
    </div>
  );
}
