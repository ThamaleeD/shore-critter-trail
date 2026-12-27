"use client";

// A burst of confetti: little paper pieces shoot out, tumble, and fall with gravity.
// Change the `burst` number to fire it again.

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, DoubleSide, Object3D, type InstancedMesh } from "three";

const COUNT = 140;
const COLORS = ["#F2B84B", "#E87DA8", "#7FD1C7", "#8E7CC3", "#F28C38", "#ffffff", "#6FBF73"];
const GRAVITY = -6;

type Piece = { x: number; y: number; z: number; vx: number; vy: number; vz: number; spin: number; angle: number };

export default function Confetti({ burst }: { burst: number }) {
  const mesh = useRef<InstancedMesh>(null);
  const pieces = useRef<Piece[]>([]);
  const helper = useMemo(() => new Object3D(), []);

  // give each piece its own colour (once)
  useLayoutEffect(() => {
    if (!mesh.current) return;
    const color = new Color();
    for (let i = 0; i < COUNT; i++) mesh.current.setColorAt(i, color.set(COLORS[i % COLORS.length]));
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  }, []);

  // fire: every piece starts in the middle and flies outwards and up
  useEffect(() => {
    if (burst === 0) return;
    pieces.current = Array.from({ length: COUNT }, () => {
      const direction = Math.random() * Math.PI * 2;
      const power = 2 + Math.random() * 4;
      return {
        x: 0, y: 0.3, z: 0.4,
        vx: Math.cos(direction) * power,
        vy: 3 + Math.random() * 5,
        vz: Math.sin(direction) * power * 0.4 + 1,
        spin: (Math.random() - 0.5) * 14,
        angle: Math.random() * Math.PI,
      };
    });
  }, [burst]);

  useFrame((_, delta) => {
    if (!mesh.current) return;
    const dt = Math.min(delta, 0.05);
    for (let i = 0; i < COUNT; i++) {
      const p = pieces.current[i];
      if (!p) {
        helper.scale.setScalar(0); // not fired yet: hide
      } else {
        p.vy += GRAVITY * dt;
        p.vx *= 0.985; // air slows them down
        p.vz *= 0.985;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.angle += p.spin * dt;
        helper.position.set(p.x, p.y, p.z);
        helper.rotation.set(p.angle, p.angle * 0.7, p.angle * 0.3);
        helper.scale.setScalar(p.y < -6 ? 0 : 1);
      }
      helper.updateMatrix();
      mesh.current.setMatrixAt(i, helper.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, COUNT]} frustumCulled={false}>
      <planeGeometry args={[0.12, 0.07]} />
      <meshBasicMaterial color="#ffffff" side={DoubleSide} />
    </instancedMesh>
  );
}
