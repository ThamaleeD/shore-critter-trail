"use client";

// Soft cloud shadows drifting slowly across town.
// Each "shadow" is a see-through dark blur floating above the rooftops, so it never blocks your view.

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, type Group } from "three";

const CLOUDS = [
  { x: -120, z: -60, w: 40, d: 26 },
  { x: -60, z: 30, w: 32, d: 20 },
  { x: -10, z: -90, w: 46, d: 28 },
  { x: 40, z: 50, w: 36, d: 22 },
  { x: 100, z: -20, w: 42, d: 26 },
  { x: 150, z: 90, w: 30, d: 20 },
];
const SPEED = 1.6; // units per second, drifting east
const WRAP = 190; // past this edge, a cloud comes back on the other side

// Paint a soft dark blob (dark in the middle, fading to nothing) onto a small picture.
function makeBlurTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "rgba(20, 40, 50, 1)");
    gradient.addColorStop(0.5, "rgba(20, 40, 50, 0.6)");
    gradient.addColorStop(1, "rgba(20, 40, 50, 0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  }
  return new CanvasTexture(canvas);
}

export default function CloudShadows() {
  const group = useRef<Group>(null);
  const texture = useMemo(() => makeBlurTexture(), []);

  useFrame((_, delta) => {
    group.current?.children.forEach((cloud) => {
      cloud.position.x += SPEED * delta;
      if (cloud.position.x > WRAP) cloud.position.x = -WRAP;
    });
  });

  return (
    <group ref={group}>
      {CLOUDS.map((c, i) => (
        <mesh key={i} position={[c.x, 4.5, c.z]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[c.w, c.d]} />
          <meshBasicMaterial map={texture} transparent opacity={0.13} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}
