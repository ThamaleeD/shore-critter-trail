"use client";

// Fluffy paper clouds drifting slowly across the map, casting soft shadows on the page.

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";

const CLOUDS = [
  { x: -120, z: -50, s: 1.2 },
  { x: -40, z: 40, s: 1 },
  { x: 20, z: -80, s: 1.4 },
  { x: 90, z: 30, s: 1.1 },
  { x: 150, z: -10, s: 0.9 },
  { x: -170, z: 90, s: 1.3 },
];
const PUFFS = [
  [0, 0, 0, 3.2],
  [3.4, -0.4, 0.6, 2.4],
  [-3.2, -0.5, -0.4, 2.5],
  [1.2, 0.9, -1, 2.2],
  [-1.4, 0.7, 1.1, 2],
];
const WRAP = 210;

export default function PaperClouds() {
  const refs = useRef<(Group | null)[]>([]);
  useFrame(({ clock }, delta) => {
    refs.current.forEach((g, i) => {
      if (!g) return;
      g.position.x += delta * (1.6 + i * 0.15);
      if (g.position.x > WRAP) g.position.x = -WRAP;
      g.position.y = 34 + Math.sin(clock.elapsedTime * 0.4 + i) * 0.8;
    });
  });
  return (
    <group>
      {CLOUDS.map((c, i) => (
        <group key={i} ref={(g) => { refs.current[i] = g; }} position={[c.x, 34, c.z]} scale={[c.s * 0.45, c.s * 0.27, c.s * 0.45]}>
          {PUFFS.map(([x, y, z, r], j) => (
            <mesh key={j} position={[x, y, z]} castShadow>
              <icosahedronGeometry args={[r, 1]} />
              <meshLambertMaterial color="#FFFDF6" flatShading transparent opacity={0.92} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}
