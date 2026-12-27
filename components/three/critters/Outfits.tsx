"use client";

// Outfits and props for each character, built from simple 3D shapes:
//  - Panty Master: tall chef's hat, frying pan with a pancake that flips
//  - Mr Log: espresso cup with steam
//  - Mrs Brewer: flat cap, eye-patch strap, apron with a hop badge, wooden mash paddle
//  - Art Party pup: a little brick kiln on its head (with a puffing chimney), paintbrush,
//    paint splotches and clay mud all over, and splashes that fly off when it dances
//
// The critter shares its current dance pose through `live`, so props can move along with the dance.

import { useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, DoubleSide, Quaternion, Vector3, type Group, type Mesh, type MeshStandardMaterial } from "three";
import type { Pose } from "./dances";
import type { CharacterId } from "./characters";

export type Live = { pose: Pose | null; t: number };
export type LiveRef = RefObject<Live>;

// The torso's outline (radius at each height); the torso shape is spun from these points.
export const BODY_OUTLINE: [number, number][] = [
  [0.001, 0.18], [0.5, 0.22], [0.76, 0.42], [0.82, 0.72], [0.76, 1.02], [0.6, 1.28], [0.42, 1.44], [0.001, 1.5],
];
const OUTLINE = BODY_OUTLINE;
// The head sits on the neck at this height; its centre is offset a little up and forward from there.
// (Head gear below is positioned relative to the neck.)
export const HEAD = { neck: 1.36, center: [0, 0.5, 0.08] as [number, number, number], radius: 0.73 };
export function bodyRadius(h: number) {
  for (let i = 1; i < OUTLINE.length; i++) {
    const [r0, h0] = OUTLINE[i - 1];
    const [r1, h1] = OUTLINE[i];
    if (h <= h1) return r0 + ((h - h0) / (h1 - h0)) * (r1 - r0);
  }
  return 0;
}
// a point on the body's surface: angle around (0 = front) and height
function onBody(angle: number, h: number, out = 0.02): [number, number, number] {
  const r = bodyRadius(h) + out;
  return [Math.sin(angle) * r, h, Math.cos(angle) * r];
}

// Keeps a hand-held prop upright (cup the right way up, pan flat) however the arm is swung:
// it undoes the arm's rotation, so the prop only moves with the hand's position.
function useUpright() {
  const ref = useRef<Group>(null);
  useFrame(() => {
    const g = ref.current;
    const arm = g?.parent?.parent; // prop → hand spot → arm
    if (!g || !arm) return;
    g.rotation.set(-arm.rotation.x, 0, -arm.rotation.z, "ZYX");
  });
  return ref;
}

// A few soft puffs that rise and fade (steam, chimney smoke).
function Puffs({ count = 4, speed = 0.5, rise = 1, size = 0.16, color = "#FFFFFF", live }: { count?: number; speed?: number; rise?: number; size?: number; color?: string; live: LiveRef }) {
  const puffs = useRef<(Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const fast = live.current.pose ? 1.8 : 1;
    puffs.current.forEach((m, i) => {
      if (!m) return;
      const phase = (clock.elapsedTime * speed * fast + i / count) % 1;
      m.position.set(Math.sin(phase * 6 + i) * 0.08, phase * rise, 0);
      m.scale.setScalar(size * (0.4 + phase));
      (m.material as MeshStandardMaterial).opacity = (1 - phase) * 0.8;
    });
  });
  return (
    <group>
      {Array.from({ length: count }, (_, i) => (
        <mesh key={i} ref={(el) => { puffs.current[i] = el; }}>
          <sphereGeometry args={[1, 12, 10]} />
          <meshStandardMaterial color={color} transparent depthWrite={false} roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------------------------------------
// HEAD GEAR (sits on the head, squashes with the body)

function ChefHat() {
  const puffs: [number, number, number, number][] = [
    [0, 0.5, 0, 0.4], [0.3, 0.42, 0.06, 0.3], [-0.3, 0.42, 0.06, 0.3], [0.08, 0.44, -0.28, 0.3], [-0.12, 0.46, 0.26, 0.3],
  ];
  return (
    <group position={[0, 1.08, -0.04]} rotation={[-0.12, 0, 0.1]} scale={0.9}>
      <mesh castShadow>
        <cylinderGeometry args={[0.44, 0.5, 0.36, 32]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.75} />
      </mesh>
      {puffs.map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} castShadow>
          <sphereGeometry args={[r, 24, 18]} />
          <meshStandardMaterial color="#FBFBF7" roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

function FlatCap() {
  return (
    <group position={[0, 1.04, 0.06]} rotation={[0.15, 0, -0.06]} scale={1.05}>
      <mesh scale={[1, 0.4, 1.05]} castShadow>
        <sphereGeometry args={[0.66, 32, 20]} />
        <meshStandardMaterial color="#5B4A3A" roughness={0.95} />
      </mesh>
      {/* brim (half a disc, sticking out the front) */}
      <mesh position={[0, -0.04, 0.5]} rotation={[0.28, 0, 0]} scale={[1, 1, 0.75]}>
        <cylinderGeometry args={[0.5, 0.5, 0.06, 32, 1, false, -Math.PI / 2, Math.PI]} />
        <meshStandardMaterial color="#4A3C2F" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.27, 0]}>
        <sphereGeometry args={[0.07, 12, 10]} />
        <meshStandardMaterial color="#4A3C2F" />
      </mesh>
    </group>
  );
}

// the eye-patch strap: a band around the head, running from the patch diagonally up over the brow
function PatchStrap() {
  const turn = useMemo(() => {
    const toPatch = new Vector3(-0.42, 0.16, 0.89).normalize(); // direction from the head's centre to the patch
    const overHead = new Vector3(0.62, 0.78, -0.1).normalize(); // up over the other side of the head
    const normal = new Vector3().crossVectors(toPatch, overHead).normalize();
    return new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), normal);
  }, []);
  return (
    <mesh position={HEAD.center} quaternion={turn} scale={[1.06, 1, 1]}>
      <torusGeometry args={[HEAD.radius - 0.02, 0.028, 8, 64]} />
      <meshStandardMaterial color="#1E1A18" roughness={0.6} />
    </mesh>
  );
}

function Kiln({ live }: { live: LiveRef }) {
  const kiln = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!kiln.current) return;
    const t = clock.elapsedTime;
    const pose = live.current.pose;
    const shaking = pose && pose.mud > 0 ? Math.sin(t * 40) * 0.12 : 0;
    kiln.current.rotation.z = -(pose?.tilt ?? 0) * 1.3 + Math.sin(t * 2.5) * 0.04 + shaking; // wobbles to stay balanced
    kiln.current.rotation.x = Math.cos(t * 2.1) * 0.03;
  });
  const brick = "#B5654A";
  return (
    <group ref={kiln} position={[0, 1.08, 0]} scale={0.85}>
      <mesh position={[0, 0.2, 0]} castShadow>
        <cylinderGeometry args={[0.4, 0.46, 0.4, 24]} />
        <meshStandardMaterial color={brick} roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.4, 0]} castShadow>
        <sphereGeometry args={[0.4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={brick} roughness={0.95} />
      </mesh>
      {/* brick rows */}
      {[0.1, 0.26, 0.42].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.43 - y * 0.06, 0.018, 6, 28]} />
          <meshStandardMaterial color="#8E4A35" roughness={1} />
        </mesh>
      ))}
      {/* door with a hot orange glow */}
      <mesh position={[0, 0.2, 0.43]}>
        <boxGeometry args={[0.26, 0.22, 0.05]} />
        <meshStandardMaterial color="#3A2A22" />
      </mesh>
      <mesh position={[0, 0.2, 0.46]}>
        <planeGeometry args={[0.18, 0.13]} />
        <meshBasicMaterial color="#FF9A3C" />
      </mesh>
      {/* a tiny clay pot cooling on top */}
      <mesh position={[-0.2, 0.72, 0.05]} castShadow>
        <cylinderGeometry args={[0.07, 0.1, 0.14, 14]} />
        <meshStandardMaterial color="#C9A27C" roughness={1} />
      </mesh>
      {/* chimney + smoke */}
      <mesh position={[0.18, 0.78, -0.06]} castShadow>
        <cylinderGeometry args={[0.07, 0.08, 0.3, 12]} />
        <meshStandardMaterial color="#8E4A35" roughness={1} />
      </mesh>
      <group position={[0.18, 0.98, -0.06]}>
        <Puffs live={live} color="#D8D2CC" size={0.14} rise={1.1} speed={0.45} />
      </group>
    </group>
  );
}

export function HeadGear({ character, live }: { character: CharacterId; live: LiveRef }) {
  if (character === "chef") return <ChefHat />;
  if (character === "brewer")
    return (
      <>
        <FlatCap />
        <PatchStrap />
      </>
    );
  if (character === "artist") return <Kiln live={live} />;
  return null;
}

// ---------------------------------------------------------------------------------------------
// BODY DECOR (apron, paint and mud, flying splashes)

function Apron() {
  return (
    <group>
      <mesh position={[0, 0.78, 0.02]}>
        <sphereGeometry args={[0.86, 40, 32, Math.PI / 2 - 1.0, 2.0, 0.95, 1.4]} />
        <meshStandardMaterial color="#35536B" roughness={0.9} side={DoubleSide} />
      </mesh>
      {/* straps */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={onBody(s * 0.4, 1.3, 0.03)} rotation={[0.55, s * 0.4, 0]}>
          <boxGeometry args={[0.09, 0.5, 0.04]} />
          <meshStandardMaterial color="#35536B" roughness={0.9} />
        </mesh>
      ))}
      {/* hop-cone badge */}
      <group position={[0.22, 1.0, 0.86]}>
        <mesh rotation-x={Math.PI}>
          <coneGeometry args={[0.08, 0.17, 8]} />
          <meshStandardMaterial color="#8DBE4F" flatShading />
        </mesh>
      </group>
    </group>
  );
}

const PAINT = ["#E84A8A", "#3FA9F5", "#F7C531", "#5CC46B", "#9B5DE5", "#FF7A3D"];

// paint splotches and clay mud stuck to the pup's fur
function PaintAndMud() {
  const blobs = useMemo(() => {
    const list: { pos: [number, number, number]; rotY: number; s: number; color: string }[] = [];
    const spots: [number, number, number, string][] = [
      [0.35, 0.55, 0.16, PAINT[0]], [-0.7, 1.0, 0.13, PAINT[1]], [1.2, 1.3, 0.12, PAINT[2]], [-1.6, 0.6, 0.18, PAINT[3]],
      [2.4, 0.9, 0.14, PAINT[4]], [-0.2, 1.2, 0.09, PAINT[5]], [0.9, 0.35, 0.15, PAINT[1]], [3.0, 1.15, 0.12, PAINT[0]],
      // a few dabs of pale pottery clay
      [-2.2, 0.3, 0.16, "#D9BC98"], [2.8, 0.25, 0.14, "#D9BC98"],
    ];
    for (const [a, h, s, color] of spots) list.push({ pos: onBody(a, h, -0.01), rotY: a, s, color });
    return list;
  }, []);
  return (
    <group>
      {blobs.map((b, i) => (
        <mesh key={i} position={b.pos} rotation={[0, b.rotY, 0]} scale={[b.s, b.s * 0.85, 0.05]}>
          <sphereGeometry args={[1, 14, 10]} />
          <meshStandardMaterial color={b.color} roughness={b.color === "#D9BC98" ? 1 : 0.35} />
        </mesh>
      ))}
    </group>
  );
}

// splashes that fly off the brush (paint) and off the fur during the shake (clay)
function Splashes({ live }: { live: LiveRef }) {
  const drops = useRef<(Mesh | null)[]>([]);
  const dirs = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * Math.PI * 2 + Math.sin(i * 7.3) * 0.3;
        return { a, up: 1.2 + ((i * 37) % 10) / 10, speed: 1.6 + ((i * 53) % 10) / 12 };
      }),
    [],
  );
  useFrame(() => {
    const pose = live.current.pose;
    drops.current.forEach((m, i) => {
      if (!m) return;
      const d = dirs[i];
      if (pose && pose.prop > 0 && i < 10) {
        // paint flung out from the brush side, in an arc that falls with gravity
        const p = pose.prop;
        m.visible = true;
        m.position.set(0.9 + Math.cos(d.a) * d.speed * p, 1.3 + d.up * p * 1.4 - 3 * p * p, 0.4 + Math.sin(d.a) * d.speed * p);
        m.scale.setScalar(0.07 * (1 - p * 0.5));
      } else if (pose && pose.mud > 0 && i >= 4) {
        // mud flying off all around during the shake
        const p = (pose.mud * 3 + i * 0.13) % 1;
        m.visible = true;
        const r = 1 + p * 2.4;
        m.position.set(Math.sin(d.a) * r, 0.9 + d.up * p - 1.6 * p * p, Math.cos(d.a) * r);
        m.scale.setScalar(0.08 * (1 - p * 0.6));
      } else m.visible = false;
    });
  });
  return (
    <group>
      {dirs.map((_, i) => (
        <mesh key={i} ref={(el) => { drops.current[i] = el; }} visible={false}>
          <sphereGeometry args={[1, 10, 8]} />
          <meshStandardMaterial color={i < 10 ? PAINT[i % PAINT.length] : "#D9BC98"} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

export function BodyDecor({ character, live }: { character: CharacterId; live: LiveRef }) {
  if (character === "brewer") return <Apron />;
  if (character === "artist")
    return (
      <>
        <PaintAndMud />
        <Splashes live={live} />
      </>
    );
  return null;
}

// ---------------------------------------------------------------------------------------------
// HAND PROPS (held in the right hand)

function Pan({ live }: { live: LiveRef }) {
  const upright = useUpright();
  const pancake = useRef<Group>(null);
  useFrame(() => {
    const pose = live.current.pose;
    if (!pancake.current) return;
    pancake.current.position.y = 0.04 + (pose?.prop ?? 0);
    pancake.current.rotation.x = pose?.propSpin ?? 0;
  });
  return (
    <group ref={upright}>
      <mesh position={[0, 0, 0.22]} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.035, 0.045, 0.42, 8]} />
        <meshStandardMaterial color="#3A2A20" roughness={0.7} />
      </mesh>
      <group position={[0, 0.02, 0.72]}>
        <mesh>
          <cylinderGeometry args={[0.36, 0.3, 0.1, 28, 1, true]} />
          <meshStandardMaterial color="#2E2E33" metalness={0.7} roughness={0.35} side={DoubleSide} />
        </mesh>
        <mesh position-y={-0.05}>
          <cylinderGeometry args={[0.3, 0.3, 0.02, 28]} />
          <meshStandardMaterial color="#2E2E33" metalness={0.7} roughness={0.35} />
        </mesh>
        <group ref={pancake}>
          <mesh scale={[1, 0.22, 1]} castShadow>
            <sphereGeometry args={[0.24, 22, 12]} />
            <meshStandardMaterial color="#E3A94F" roughness={0.6} />
          </mesh>
          <mesh position={[0.03, 0.06, 0.02]}>
            <boxGeometry args={[0.08, 0.04, 0.08]} />
            <meshStandardMaterial color="#FBE7A1" />
          </mesh>
        </group>
      </group>
    </group>
  );
}

function EspressoCup({ live }: { live: LiveRef }) {
  const upright = useUpright();
  return (
    <group ref={upright}>
      <group position={[0, 0.08, 0.1]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.14, 0.1, 0.2, 20]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.3} />
        </mesh>
        <mesh position-y={0.095}>
          <cylinderGeometry args={[0.125, 0.125, 0.01, 20]} />
          <meshStandardMaterial color="#5A3A22" roughness={0.4} />
        </mesh>
        {/* kraft paper sleeve */}
        <mesh position-y={-0.01}>
          <cylinderGeometry args={[0.135, 0.115, 0.08, 20]} />
          <meshStandardMaterial color="#B98B5E" roughness={1} />
        </mesh>
        <mesh position={[0.15, 0.01, 0]}>
          <torusGeometry args={[0.055, 0.02, 8, 16]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.3} />
        </mesh>
        <group position-y={0.14}>
          <Puffs live={live} count={3} size={0.07} rise={0.5} speed={0.7} />
        </group>
      </group>
    </group>
  );
}

function MashPaddle({ live }: { live: LiveRef }) {
  const upright = useUpright();
  const paddle = useRef<Group>(null);
  useFrame(() => {
    const stir = live.current.pose?.stir ?? 0;
    if (paddle.current) paddle.current.rotation.set(Math.sin(stir) * 0.3, 0, Math.cos(stir) * 0.3 - (stir ? 0.3 : 0));
  });
  return (
    <group ref={upright}>
      <group ref={paddle}>
        <mesh position-y={0.2}>
          <cylinderGeometry args={[0.035, 0.035, 1.1, 10]} />
          <meshStandardMaterial color="#B08355" roughness={0.9} />
        </mesh>
        <mesh position-y={0.92} castShadow>
          <boxGeometry args={[0.24, 0.42, 0.05]} />
          <meshStandardMaterial color="#C49464" roughness={0.9} />
        </mesh>
        {[0.82, 0.92, 1.02].map((y) => (
          <mesh key={y} position={[0, y, 0]} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.03, 0.03, 0.06, 10]} />
            <meshStandardMaterial color="#5A4028" />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Paintbrush() {
  const tip = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    // the paint on the brush cycles through the rainbow
    (tip.current?.material as MeshStandardMaterial | undefined)?.color.setHSL((clock.elapsedTime * 0.15) % 1, 0.75, 0.55);
  });
  return (
    <group rotation-x={-1.1}>
      <mesh position-y={-0.25}>
        <cylinderGeometry args={[0.03, 0.035, 0.6, 8]} />
        <meshStandardMaterial color="#C2452D" roughness={0.5} />
      </mesh>
      <mesh position-y={-0.58}>
        <cylinderGeometry args={[0.04, 0.035, 0.1, 10]} />
        <meshStandardMaterial color="#C9CCD1" metalness={0.8} roughness={0.25} />
      </mesh>
      <mesh ref={tip} position-y={-0.72} rotation-x={Math.PI}>
        <coneGeometry args={[0.055, 0.2, 10]} />
        <meshStandardMaterial roughness={0.3} />
      </mesh>
    </group>
  );
}

export function HandProp({ character, live }: { character: CharacterId; live: LiveRef }) {
  if (character === "chef") return <Pan live={live} />;
  if (character === "barista") return <EspressoCup live={live} />;
  if (character === "brewer") return <MashPaddle live={live} />;
  if (character === "artist") return <Paintbrush />;
  return null;
}

// ---------------------------------------------------------------------------------------------
// the swirl painted on Mr Log's dizzy eyes
let spiral: CanvasTexture | null = null;
export function spiralTexture() {
  if (spiral) return spiral;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.strokeStyle = "#3B2A20";
  g.lineWidth = 9;
  g.lineCap = "round";
  g.beginPath();
  for (let a = 0; a < Math.PI * 6; a += 0.05) {
    const r = 4 + a * 3.0;
    g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
  }
  g.stroke();
  spiral = new CanvasTexture(c);
  return spiral;
}
