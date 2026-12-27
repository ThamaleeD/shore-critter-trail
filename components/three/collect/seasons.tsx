"use client";

// Backgrounds for the pop-out show, in two Kamloops seasons:
//  - SUMMER: bright blue sky, green rolling hills, leafy trees and pines, a meadow of flowers, birds flying past, a warm sun
//  - WINTER WONDERLAND: deep evening blue to icy white, snowy hills, frosted pines, the North Star, a moon,
//    falling snow, and Santa's sleigh flying across the sky
// Extras saved for future themes: floating hearts (e.g. a Valentine's theme) and dance-move name bubbles.
// For now the plain look uses big floating snowflakes in winter and nothing extra in summer.

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, ExtrudeGeometry, Shape, type Group, type Mesh, type MeshBasicMaterial, type MeshStandardMaterial, type Points } from "three";

export type Season = "summer" | "winter";

export const SEASONS = {
  summer: {
    label: "Kamloops summer",
    icon: "☀️",
    background: "linear-gradient(180deg, #3D9FE0 0%, #86CCF2 45%, #CDEBD0 80%, #9ED27A 100%)",
    text: "#4A2A0E",
    glow: "rgba(255,245,220,0.9)",
    rays: "#FFB347",
    stage: "#A4D97E",
    ring: "#F2C94C",
    ground: "#6FB84C",
    hillFar: "#86C46A",
    hillNear: "#62A84C",
    pine: "#3F7A3A",
    snowCaps: false,
  },
  winter: {
    label: "Winter wonderland",
    icon: "❄️",
    background: "linear-gradient(180deg, #1B336A 0%, #4767A8 42%, #A7C3EA 78%, #E6F0FB 100%)",
    text: "#FFFFFF",
    glow: "rgba(20,40,90,0.85)",
    rays: "#BFE3FF",
    stage: "#F6FAFF",
    ring: "#78B4E6",
    ground: "#EEF4FC",
    hillFar: "#D3E1F3",
    hillNear: "#EEF4FC",
    pine: "#2D5643",
    snowCaps: true,
  },
} as const;

// Kamloops: November to March feels like winter, the rest is summer
export function seasonForToday(): Season {
  const month = new Date().getMonth(); // 0 = January
  return month >= 10 || month <= 2 ? "winter" : "summer";
}

function Pine({ position, scale, color, snow }: { position: [number, number, number]; scale: number; color: string; snow: boolean }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.08, 0.1, 0.5, 6]} />
        <meshStandardMaterial color="#6B4A33" roughness={1} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <group key={i} position={[0, 0.75 + i * 0.5, 0]}>
          <mesh>
            <coneGeometry args={[0.7 - i * 0.18, 0.9, 8]} />
            <meshStandardMaterial color={color} roughness={0.9} flatShading />
          </mesh>
          {snow && (
            <mesh position={[0, 0.2, 0]}>
              <coneGeometry args={[(0.7 - i * 0.18) * 0.62, 0.5, 8]} />
              <meshStandardMaterial color="#FFFFFF" roughness={0.8} flatShading />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
}

// falling snow: hundreds of soft dots drifting down and looping back to the top
function Snowfall() {
  const points = useRef<Points>(null);
  const { geometry, dot, drift } = useMemo(() => {
    const count = 420;
    const pos = new Float32Array(count * 3);
    const drift = new Float32Array(count);
    let seed = 42; // same "random" snow every time (React wants repeatable results)
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rnd() - 0.5) * 20;
      pos[i * 3 + 1] = rnd() * 11 - 1;
      pos[i * 3 + 2] = rnd() * 12 - 8;
      drift[i] = rnd() * Math.PI * 2;
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(pos, 3));
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const g = c.getContext("2d")!;
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
    return { geometry, dot: new CanvasTexture(c), drift };
  }, []);
  useFrame(({ clock }, delta) => {
    const attr = points.current?.geometry.getAttribute("position") as BufferAttribute | undefined;
    if (!attr) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < attr.count; i++) {
      let y = attr.getY(i) - delta * (0.6 + (i % 5) * 0.12);
      if (y < -1) y = 10;
      attr.setY(i, y);
      attr.setX(i, attr.getX(i) + Math.sin(t * 0.8 + drift[i]) * delta * 0.25);
    }
    attr.needsUpdate = true;
  });
  return (
    <points ref={points} geometry={geometry}>
      <pointsMaterial map={dot} size={0.14} transparent depthWrite={false} color="#FFFFFF" />
    </points>
  );
}

export function Backdrop({ season }: { season: Season }) {
  const S = SEASONS[season];
  const pines: [number, number, number, number][] = [
    [-8.5, 0.9, -10.5, 1.3], [-6.8, 1.2, -11.5, 1.1], [-5.2, 0.7, -9.8, 1.0], [6.2, 0.6, -9.6, 1.2], [7.8, 1.0, -10.8, 1.4], [4.6, 0.3, -9.2, 0.9],
  ];
  return (
    <group>
      {/* the ground all around (green meadow or snow) */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.03, 0]} receiveShadow>
        <circleGeometry args={[40, 64]} />
        <meshStandardMaterial color={S.ground} roughness={1} />
      </mesh>
      {/* rolling hills (green in summer, snowy in winter) */}
      <mesh position={[0, -3.0, -15]} scale={[2.2, 0.5, 1]}>
        <sphereGeometry args={[9, 48, 24]} />
        <meshStandardMaterial color={S.hillFar} roughness={1} />
      </mesh>
      <mesh position={[-7.5, -2.3, -11]} scale={[1.3, 0.55, 1]}>
        <sphereGeometry args={[6.5, 40, 20]} />
        <meshStandardMaterial color={S.hillNear} roughness={1} />
      </mesh>
      <mesh position={[7.5, -2.4, -10.5]} scale={[1.3, 0.52, 1]}>
        <sphereGeometry args={[6.8, 40, 20]} />
        <meshStandardMaterial color={S.hillNear} roughness={1} />
      </mesh>
      {pines.map(([x, y, z, s], i) => (
        <Pine key={i} position={[x, y, z]} scale={s} color={S.pine} snow={S.snowCaps} />
      ))}

      {season === "summer" ? (
        <>
          {/* the hot Kamloops sun */}
          <mesh position={[6, 5.6, -14]}>
            <circleGeometry args={[1.5, 48]} />
            <meshBasicMaterial color="#FFE27A" />
          </mesh>
          <mesh position={[6, 5.6, -14.1]}>
            <circleGeometry args={[2.3, 48]} />
            <meshBasicMaterial color="#FFF3C4" transparent opacity={0.5} />
          </mesh>
          <Sparkles count={25} scale={[16, 7, 6]} position={[0, 3, -3]} size={3} speed={0.25} color="#FFF6C8" />
          <SummerMeadow />
          <Birds />
        </>
      ) : (
        <>
          <mesh position={[-6.5, 5.6, -14]}>
            <circleGeometry args={[0.8, 48]} />
            <meshBasicMaterial color="#F4F7FF" />
          </mesh>
          <NorthStar />
          <SantaSleigh />
          <Sparkles count={50} scale={[20, 5, 2]} position={[0, 7, -13]} size={2} speed={0.1} color="#FFFFFF" />
          <Snowfall />
        </>
      )}
    </group>
  );
}

// a little 3D heart
function heartGeometry() {
  const s = new Shape();
  s.moveTo(0, 0.25);
  s.bezierCurveTo(0, 0.5, -0.5, 0.5, -0.5, 0.15);
  s.bezierCurveTo(-0.5, -0.15, 0, -0.3, 0, -0.55);
  s.bezierCurveTo(0, -0.3, 0.5, -0.15, 0.5, 0.15);
  s.bezierCurveTo(0.5, 0.5, 0, 0.5, 0, 0.25);
  const g = new ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 3 });
  g.center();
  return g;
}

// hearts that float up around the dancing critter
export function FloatingHearts() {
  const geometry = useMemo(() => heartGeometry(), []);
  const hearts = useRef<(Mesh | null)[]>([]);
  const COUNT = 9;
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    hearts.current.forEach((m, i) => {
      if (!m) return;
      const phase = (t * 0.32 + i / COUNT) % 1;
      const side = i % 2 ? 1 : -1;
      m.position.set(side * (1.5 + (i % 3) * 0.45) + Math.sin(phase * 7 + i) * 0.2, 0.6 + phase * 3.8, 0.4 + (i % 3) * 0.3);
      m.rotation.set(0, Math.sin(t * 2 + i) * 0.5, Math.sin(t * 3 + i) * 0.2);
      const pop = phase < 0.15 ? phase / 0.15 : 1;
      m.scale.setScalar(0.32 * pop * (1 + Math.sin(t * 8 + i) * 0.08)); // little heartbeat
      (m.material as MeshStandardMaterial).opacity = phase > 0.75 ? (1 - phase) / 0.25 : 1;
    });
  });
  return (
    <group>
      {Array.from({ length: COUNT }, (_, i) => (
        <mesh key={i} ref={(el) => { hearts.current[i] = el; }} geometry={geometry}>
          <meshStandardMaterial color={i % 3 === 0 ? "#FF8FB8" : "#FF5C93"} roughness={0.3} transparent />
        </mesh>
      ))}
    </group>
  );
}

// a 3D snowflake: six arms, each with two little side branches
function snowflakeGeometry() {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const arm = new BoxGeometry(0.06, 0.5, 0.03);
    arm.translate(0, 0.25, 0);
    arm.rotateZ(a);
    parts.push(arm);
    for (const side of [-1, 1]) {
      const twig = new BoxGeometry(0.04, 0.16, 0.03);
      twig.translate(0, 0.08, 0);
      twig.rotateZ(side * 0.8);
      twig.translate(0, 0.3, 0);
      twig.rotateZ(a);
      parts.push(twig);
    }
  }
  return mergeGeometries(parts)!;
}

// big snowflakes that drift down and twirl around the critter (winter wonderland)
export function FloatingFlakes() {
  const geometry = useMemo(() => snowflakeGeometry(), []);
  const flakes = useRef<(Mesh | null)[]>([]);
  const COUNT = 10;
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    flakes.current.forEach((m, i) => {
      if (!m) return;
      const phase = (t * 0.12 + i / COUNT) % 1;
      const side = i % 2 ? 1 : -1;
      m.position.set(side * (1.7 + (i % 3) * 0.55) + Math.sin(t * 0.7 + i) * 0.35, 4.6 - phase * 4.8, -0.2 + (i % 3) * 0.4);
      m.rotation.set(Math.sin(t * 0.5 + i) * 0.6, t * 0.4 + i, t * 0.3 * side);
      const fade = phase < 0.1 ? phase / 0.1 : phase > 0.85 ? (1 - phase) / 0.15 : 1;
      m.scale.setScalar(0.42 + (i % 3) * 0.12);
      (m.material as MeshStandardMaterial).opacity = fade * 0.95;
    });
  });
  return (
    <group>
      {Array.from({ length: COUNT }, (_, i) => (
        <mesh key={i} ref={(el) => { flakes.current[i] = el; }} geometry={geometry}>
          <meshStandardMaterial color="#FFFFFF" emissive="#CFE6FF" emissiveIntensity={0.35} roughness={0.25} metalness={0.1} transparent />
        </mesh>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------------------------------------
// SUMMER: leafy trees and a meadow of flowers around the stage

function LeafyTree({ position, scale }: { position: [number, number, number]; scale: number }) {
  const blobs: [number, number, number, number, string][] = [
    [0, 1.55, 0, 0.75, "#5DAA47"], [0.45, 1.3, 0.1, 0.55, "#4E9A3E"], [-0.45, 1.3, 0.05, 0.55, "#6BB852"], [0, 2.05, -0.05, 0.5, "#74C25A"],
  ];
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.1, 0.15, 1.0, 8]} />
        <meshStandardMaterial color="#7A5634" roughness={1} />
      </mesh>
      {blobs.map(([x, y, z, r, c], i) => (
        <mesh key={i} position={[x, y, z]} castShadow>
          <icosahedronGeometry args={[r, 1]} />
          <meshStandardMaterial color={c} roughness={0.9} flatShading />
        </mesh>
      ))}
    </group>
  );
}

const PETALS = ["#FF8FB8", "#FFD84D", "#FFFFFF", "#B48CF2", "#FF9F5A", "#7EC8F2"];

function Flower({ position, color, scale }: { position: [number, number, number]; color: string; scale: number }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.z = Math.sin(clock.elapsedTime * 1.6 + position[0] * 2) * 0.12; // sways in the breeze
  });
  return (
    <group ref={ref} position={position} scale={scale}>
      <mesh position={[0, 0.18, 0]}>
        <cylinderGeometry args={[0.015, 0.02, 0.36, 5]} />
        <meshStandardMaterial color="#3F8A3A" />
      </mesh>
      <group position={[0, 0.38, 0]} rotation-x={-0.5}>
        {[0, 1, 2, 3, 4].map((i) => {
          const a = (i / 5) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.07, Math.sin(a) * 0.07, 0]} scale={[1, 1, 0.35]}>
              <sphereGeometry args={[0.06, 10, 8]} />
              <meshStandardMaterial color={color} roughness={0.6} />
            </mesh>
          );
        })}
        <mesh position={[0, 0, 0.02]}>
          <sphereGeometry args={[0.04, 10, 8]} />
          <meshStandardMaterial color="#F2B33D" />
        </mesh>
      </group>
    </group>
  );
}

// where the flowers grow: a ring around the stage (worked out once, the same every time)
const FLOWERS = (() => {
  let seed = 9;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const list: { pos: [number, number, number]; color: string; s: number }[] = [];
  for (let i = 0; i < 46; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 3.7 + rnd() * 3.5;
    const z = Math.sin(a) * r * 0.8 - 0.5;
    if (z > 3.2) continue; // not right in front of the camera
    list.push({ pos: [Math.cos(a) * r, 0, z], color: PETALS[i % PETALS.length], s: 0.9 + rnd() * 0.8 });
  }
  return list;
})();

function SummerMeadow() {
  const flowers = FLOWERS;
  const trees: [number, number, number, number][] = [
    [-6.5, 0, -6, 1.3], [-9, 0, -8.5, 1.6], [7, 0, -6.5, 1.4], [9.5, 0, -9, 1.7], [-4.2, 0.9, -10.5, 1.2], [3.8, 0.8, -11, 1.1],
  ];
  return (
    <group>
      {trees.map(([x, y, z, sc], i) => (
        <LeafyTree key={i} position={[x, y, z]} scale={sc} />
      ))}
      {flowers.map((f, i) => (
        <Flower key={i} position={f.pos} color={f.color} scale={f.s} />
      ))}
    </group>
  );
}

// a little flock of birds flapping across the sky
function Birds() {
  const flock = useRef<Group>(null);
  const wings = useRef<(Group | null)[]>([]);
  const birds: [number, number, number][] = [[0, 0, 0], [-0.9, -0.35, 0.3], [-0.8, 0.4, -0.2], [-1.8, -0.1, 0.1], [-1.7, 0.75, 0.2]];
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (flock.current) {
      const p = (t * 0.06) % 1;
      flock.current.position.set(-14 + p * 28, 4.6 + Math.sin(p * Math.PI * 2) * 0.5, -9);
    }
    wings.current.forEach((w, i) => {
      if (w) w.rotation.x = Math.sin(t * 9 + i * 1.3) * 0.7; // flap!
    });
  });
  return (
    <group ref={flock}>
      {birds.map(([x, y, z], i) => (
        <group key={i} position={[x, y, z]} rotation-y={-Math.PI / 2}>
          <mesh scale={[0.5, 0.5, 1]}>
            <sphereGeometry args={[0.12, 10, 8]} />
            <meshStandardMaterial color="#3B4A63" />
          </mesh>
          {[-1, 1].map((sd) => (
            <group key={sd} ref={(el) => { wings.current[i * 2 + (sd > 0 ? 1 : 0)] = el; }} scale={[sd, 1, 1]}>
              <mesh position={[0.17, 0.02, 0]} rotation-z={0.15}>
                <boxGeometry args={[0.32, 0.02, 0.12]} />
                <meshStandardMaterial color="#3B4A63" />
              </mesh>
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------------------------------------
// WINTER: the North Star and Santa's sleigh

function starShape(points: number, outer: number, inner: number) {
  const s = new Shape();
  for (let i = 0; i <= points * 2; i++) {
    const r = i % 2 === 0 ? (i % 4 === 0 ? outer : outer * 0.55) : inner; // long and short points
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  return s;
}

function NorthStar() {
  const star = useRef<Group>(null);
  const glow = useRef<Mesh>(null);
  const shape = useMemo(() => starShape(8, 0.9, 0.12), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (star.current) star.current.scale.setScalar(1 + Math.sin(t * 2.2) * 0.08 + Math.sin(t * 5.3) * 0.04); // twinkle
    if (glow.current) (glow.current.material as MeshBasicMaterial).opacity = 0.35 + Math.sin(t * 2.2) * 0.12;
  });
  return (
    <group position={[3.6, 6.4, -15]} scale={0.8}>
      <mesh ref={glow}>
        <circleGeometry args={[1.5, 48]} />
        <meshBasicMaterial color="#DCEBFF" transparent opacity={0.35} depthWrite={false} />
      </mesh>
      <group ref={star}>
        <mesh position-z={0.01}>
          <shapeGeometry args={[shape]} />
          <meshBasicMaterial color="#FFFBEA" />
        </mesh>
        {/* long shimmering rays */}
        <mesh position-z={0.005}>
          <planeGeometry args={[0.05, 4.2]} />
          <meshBasicMaterial color="#FFFFFF" transparent opacity={0.55} depthWrite={false} />
        </mesh>
        <mesh position-z={0.005}>
          <planeGeometry args={[3.2, 0.04]} />
          <meshBasicMaterial color="#FFFFFF" transparent opacity={0.45} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}

function Reindeer({ position, phase, rudolph = false }: { position: [number, number, number]; phase: number; rudolph?: boolean }) {
  const legs = useRef<(Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 8 + phase;
    legs.current.forEach((l, i) => {
      if (l) l.rotation.z = Math.sin(t + (i % 2) * Math.PI) * 0.6; // galloping through the air
    });
  });
  const fur = "#8A5A3A";
  return (
    <group position={position}>
      <mesh scale={[1, 0.6, 0.55]}>
        <sphereGeometry args={[0.32, 14, 10]} />
        <meshStandardMaterial color={fur} roughness={0.9} />
      </mesh>
      {/* neck + head */}
      <mesh position={[0.3, 0.22, 0]} rotation-z={-0.7}>
        <cylinderGeometry args={[0.06, 0.08, 0.3, 8]} />
        <meshStandardMaterial color={fur} />
      </mesh>
      <mesh position={[0.42, 0.36, 0]} scale={[1.3, 1, 1]}>
        <sphereGeometry args={[0.1, 12, 10]} />
        <meshStandardMaterial color={fur} />
      </mesh>
      <mesh position={[0.55, 0.34, 0]}>
        <sphereGeometry args={rudolph ? [0.05, 10, 8] : [0.03, 8, 6]} />
        {rudolph ? <meshBasicMaterial color="#FF2A2A" /> : <meshStandardMaterial color="#2B1D1A" />}
      </mesh>
      {rudolph && (
        <mesh position={[0.55, 0.34, 0]}>
          <sphereGeometry args={[0.12, 12, 10]} />
          <meshBasicMaterial color="#FF6A6A" transparent opacity={0.35} depthWrite={false} />
        </mesh>
      )}
      {/* antlers */}
      {[-1, 1].map((sd) => (
        <group key={sd} position={[0.38, 0.45, sd * 0.05]} rotation={[sd * 0.4, 0, 0.2]}>
          <mesh position-y={0.1}>
            <cylinderGeometry args={[0.012, 0.015, 0.2, 5]} />
            <meshStandardMaterial color="#D9C29A" />
          </mesh>
          <mesh position={[0.05, 0.13, 0]} rotation-z={-0.8}>
            <cylinderGeometry args={[0.01, 0.012, 0.1, 5]} />
            <meshStandardMaterial color="#D9C29A" />
          </mesh>
        </group>
      ))}
      {/* legs */}
      {[[0.18, 0.08], [0.18, -0.08], [-0.18, 0.08], [-0.18, -0.08]].map(([x, z], i) => (
        <mesh key={i} ref={(el) => { legs.current[i] = el; }} position={[x, -0.18, z]}>
          <cylinderGeometry args={[0.025, 0.02, 0.3, 5]} />
          <meshStandardMaterial color="#6E4A30" />
        </mesh>
      ))}
    </group>
  );
}

function SantaSleigh() {
  const team = useRef<Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (!team.current) return;
    const p = (t * 0.055 + 0.15) % 1; // one trip across the sky about every 18 seconds
    team.current.position.set(-15 + p * 30, 4.4 + Math.sin(p * Math.PI) * 1.1 + Math.sin(t * 2.4) * 0.08, -12.5);
    team.current.rotation.z = Math.cos(p * Math.PI) * 0.12; // climbing, then gliding down
  });
  const red = "#C8262E";
  const gold = "#E8C25A";
  return (
    <group ref={team} scale={0.75}>
      {/* the sleigh */}
      <group>
        <mesh position={[0, 0.15, 0]}>
          <boxGeometry args={[0.9, 0.35, 0.5]} />
          <meshStandardMaterial color={red} roughness={0.5} />
        </mesh>
        <mesh position={[-0.42, 0.4, 0]}>
          <boxGeometry args={[0.12, 0.45, 0.5]} />
          <meshStandardMaterial color={red} roughness={0.5} />
        </mesh>
        <mesh position={[0.48, 0.2, 0]} rotation-z={0.5}>
          <boxGeometry args={[0.12, 0.35, 0.5]} />
          <meshStandardMaterial color={red} roughness={0.5} />
        </mesh>
        {/* gold trim and curly runners */}
        <mesh position={[0, 0.33, 0]}>
          <boxGeometry args={[0.92, 0.04, 0.52]} />
          <meshStandardMaterial color={gold} metalness={0.7} roughness={0.3} />
        </mesh>
        {[-0.22, 0.22].map((z) => (
          <group key={z} position={[0, -0.08, z]}>
            <mesh>
              <boxGeometry args={[1.1, 0.03, 0.03]} />
              <meshStandardMaterial color={gold} metalness={0.7} roughness={0.3} />
            </mesh>
            <mesh position={[0.6, 0.1, 0]}>
              <torusGeometry args={[0.1, 0.015, 6, 16, Math.PI * 1.3]} />
              <meshStandardMaterial color={gold} metalness={0.7} roughness={0.3} />
            </mesh>
          </group>
        ))}
        {/* sack of presents */}
        <mesh position={[-0.25, 0.48, 0]}>
          <sphereGeometry args={[0.2, 12, 10]} />
          <meshStandardMaterial color="#8C6B48" roughness={1} />
        </mesh>
        {/* Santa */}
        <group position={[0.12, 0.45, 0]}>
          <mesh scale={[1, 1.1, 1]}>
            <sphereGeometry args={[0.18, 14, 12]} />
            <meshStandardMaterial color={red} />
          </mesh>
          <mesh position={[0.02, 0.24, 0]}>
            <sphereGeometry args={[0.1, 12, 10]} />
            <meshStandardMaterial color="#F2C9A8" />
          </mesh>
          <mesh position={[0.07, 0.19, 0]} scale={[0.7, 1, 1]}>
            <sphereGeometry args={[0.1, 12, 10]} />
            <meshStandardMaterial color="#FFFFFF" />
          </mesh>
          <mesh position={[0, 0.36, 0]} rotation-z={-0.4}>
            <coneGeometry args={[0.09, 0.2, 10]} />
            <meshStandardMaterial color={red} />
          </mesh>
          <mesh position={[0.07, 0.44, 0]}>
            <sphereGeometry args={[0.035, 8, 6]} />
            <meshStandardMaterial color="#FFFFFF" />
          </mesh>
          {/* waving arm */}
          <mesh position={[0.08, 0.15, 0.17]} rotation-x={-0.8}>
            <capsuleGeometry args={[0.04, 0.16, 4, 8]} />
            <meshStandardMaterial color={red} />
          </mesh>
        </group>
      </group>
      {/* reins */}
      {[-0.12, 0.12].map((z) => (
        <mesh key={z} position={[1.35, 0.25, z]} rotation-z={Math.PI / 2 - 0.08}>
          <cylinderGeometry args={[0.006, 0.006, 1.8, 4]} />
          <meshBasicMaterial color="#5A3A22" />
        </mesh>
      ))}
      {/* the reindeer team, Rudolph in front */}
      <Reindeer position={[1.2, 0.3, 0.18]} phase={0} />
      <Reindeer position={[1.2, 0.3, -0.18]} phase={1.2} />
      <Reindeer position={[2.0, 0.34, 0.18]} phase={0.6} />
      <Reindeer position={[2.0, 0.34, -0.18]} phase={1.8} />
      <Reindeer position={[2.8, 0.38, 0]} phase={0.3} rudolph />
      {/* a twinkly trail of magic behind */}
      <Sparkles count={30} scale={[2.5, 0.6, 0.6]} position={[-1.4, 0.1, 0]} size={2.5} speed={0.6} color="#FFE9A8" />
    </group>
  );
}
