"use client";

// The trail as a line of red paper dots. When the map opens they appear one after another along the route,
// and then little "footstep" hops keep travelling along the trail from stop 1 towards the last stop.

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CatmullRomCurve3, CylinderGeometry, InstancedMesh, MeshLambertMaterial, MeshBasicMaterial, Object3D, Vector3 } from "three";
import type { Pt } from "@/lib/north-shore-map";
import { TRAIL_RED } from "./paperTextures";

const SPACING = 2.2; // gap between dots (map units)

const dotGeometry = new CylinderGeometry(0.42, 0.42, 0.12, 14);
const haloGeometry = new CylinderGeometry(0.72, 0.72, 0.04, 14);
const dotMaterial = new MeshLambertMaterial({ color: TRAIL_RED });
const haloMaterial = new MeshBasicMaterial({ color: "#FFF8E6", transparent: true, opacity: 0.85 });

export default function TrailDots({ points }: { points: Pt[] }) {
  const dots = useMemo(() => {
    if (points.length < 2) return [];
    const curve = new CatmullRomCurve3(points.map(([x, z]) => new Vector3(x, 0, z)), false, "catmullrom", 0.5);
    const count = Math.floor(curve.getLength() / SPACING);
    return Array.from({ length: count + 1 }, (_, i) => curve.getPointAt(i / count));
  }, [points]);

  const dotsRef = useRef<InstancedMesh>(null);
  const halosRef = useRef<InstancedMesh>(null);
  const started = useRef<number | null>(null);
  const helper = useMemo(() => new Object3D(), []);

  useFrame(({ clock }) => {
    if (!dotsRef.current || !halosRef.current) return;
    if (started.current === null) started.current = clock.elapsedTime;
    const t = clock.elapsedTime - started.current;
    dots.forEach((p, i) => {
      // draw-in: each dot pops in a moment after the one before
      const appear = Math.min(1, Math.max(0, (t - 1.2 - i * 0.025) * 5));
      const popScale = appear < 1 ? appear * (1 + Math.sin(appear * Math.PI) * 0.6) : 1;
      // footsteps: a hop wave that travels along the trail
      const wave = Math.sin(i * 0.55 - t * 4);
      const hop = Math.pow(Math.max(0, wave), 8) * 0.55;

      helper.position.set(p.x, 0.12 + hop, p.z);
      helper.rotation.set(0, 0, 0);
      helper.scale.setScalar(popScale * (1 + hop * 0.5));
      helper.updateMatrix();
      dotsRef.current!.setMatrixAt(i, helper.matrix);

      helper.position.set(p.x, 0.06, p.z);
      helper.scale.setScalar(popScale);
      helper.updateMatrix();
      halosRef.current!.setMatrixAt(i, helper.matrix);
    });
    dotsRef.current.instanceMatrix.needsUpdate = true;
    halosRef.current.instanceMatrix.needsUpdate = true;
  });

  if (dots.length === 0) return null;
  return (
    <group>
      <instancedMesh key={`h${dots.length}`} ref={halosRef} args={[haloGeometry, haloMaterial, dots.length]} frustumCulled={false} />
      <instancedMesh key={`d${dots.length}`} ref={dotsRef} args={[dotGeometry, dotMaterial, dots.length]} castShadow frustumCulled={false} />
    </group>
  );
}
