"use client";

// Little people strolling the sidewalks and footpaths, bobbing as they walk,
// turning round at the end of their street. Fewer people are out at night.

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CapsuleGeometry, Color, InstancedMesh, MeshStandardMaterial, Object3D, SphereGeometry } from "three";
import { MAP, makePolyline } from "@/lib/north-shore-map";
import { seededRandom } from "./buildGeometry";
import { sky } from "./sky";

const COUNT = 90;
const SHIRTS = ["#E05A47", "#3F7CC4", "#F2C14E", "#5BAA6A", "#8A6FC4", "#F28C38", "#2F3B45", "#E87DA8"];
const SKIN = ["#F1C9A5", "#D9A27C", "#A9714B", "#6E4B32", "#F6D7BD"];

const bodyGeometry = new CapsuleGeometry(0.075, 0.2, 4, 8);
const headGeometry = new SphereGeometry(0.075, 10, 10);
const bodyMaterial = new MeshStandardMaterial({ color: "#ffffff", roughness: 0.8 });
const headMaterial = new MeshStandardMaterial({ color: "#ffffff", roughness: 0.7 });

export default function People() {
  const walkers = useMemo(() => {
    const random = seededRandom(23);
    const candidates = MAP.roads.filter((r) => (r.k === "street" || r.k === "path") && r.p.length >= 2);
    return Array.from({ length: COUNT }, (_, i) => {
      let road = candidates[Math.floor(random() * candidates.length)];
      for (let tries = 0; tries < 5; tries++) {
        const line = makePolyline(road.p);
        if (line.total > 8) break;
        road = candidates[Math.floor(random() * candidates.length)];
      }
      const line = makePolyline(road.p);
      return {
        line,
        side: road.k === "street" ? (road.w / 2 + 0.2) * (random() < 0.5 ? 1 : -1) : (random() - 0.5) * 0.2,
        speed: 0.6 + random() * 0.5,
        start: random() * line.total,
        phase: random() * 10,
        nightOwl: i % 4 === 0, // a quarter of people stay out at night
        shirt: SHIRTS[Math.floor(random() * SHIRTS.length)],
        skin: SKIN[Math.floor(random() * SKIN.length)],
      };
    });
  }, []);

  const bodies = useRef<InstancedMesh>(null);
  const heads = useRef<InstancedMesh>(null);
  const helper = useMemo(() => new Object3D(), []);

  useLayoutEffect(() => {
    const color = new Color();
    walkers.forEach((w, i) => {
      bodies.current?.setColorAt(i, color.set(w.shirt));
      heads.current?.setColorAt(i, color.set(w.skin));
    });
    if (bodies.current?.instanceColor) bodies.current.instanceColor.needsUpdate = true;
    if (heads.current?.instanceColor) heads.current.instanceColor.needsUpdate = true;
  }, [walkers]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (!bodies.current || !heads.current) return;
    walkers.forEach((w, i) => {
      // walk to the end of the street and back (ping-pong)
      const travelled = w.start + t * w.speed;
      const lap = travelled % (w.line.total * 2);
      const forward = lap < w.line.total;
      const spot = w.line.at(forward ? lap : w.line.total * 2 - lap);
      const x = spot.x - Math.sin(spot.angle) * w.side;
      const z = spot.z + Math.cos(spot.angle) * w.side;
      const bob = Math.abs(Math.sin(t * 7 + w.phase)) * 0.04;
      const hidden = sky.night > 0.6 && !w.nightOwl;
      const scale = hidden ? 0 : 1;
      const facing = -spot.angle + (forward ? 0 : Math.PI);

      helper.position.set(x, 0.18 + bob, z);
      helper.rotation.set(0, facing, Math.sin(t * 7 + w.phase) * 0.06);
      helper.scale.setScalar(scale);
      helper.updateMatrix();
      bodies.current!.setMatrixAt(i, helper.matrix);

      helper.position.set(x, 0.4 + bob, z);
      helper.updateMatrix();
      heads.current!.setMatrixAt(i, helper.matrix);
    });
    bodies.current.instanceMatrix.needsUpdate = true;
    heads.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh ref={bodies} args={[bodyGeometry, bodyMaterial, COUNT]} castShadow frustumCulled={false} />
      <instancedMesh ref={heads} args={[headGeometry, headMaterial, COUNT]} frustumCulled={false} />
    </group>
  );
}
