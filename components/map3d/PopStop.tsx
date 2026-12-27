"use client";

// One critter stop on the pop-up map.
//  - Not found yet: a cardboard "?" cutout on a little stick, wobbling gently and always turned towards you.
//  - Found: the 3D plush critter standing on a paper pedestal, with a gold number badge floating above.
//  - It pops up out of the page when the map opens, and grows as you zoom out so it's easy to spot.

import { useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Billboard } from "@react-three/drei";
import { DoubleSide, type Group } from "three";
import Critter from "../three/Critter";
import type { MuralSpot } from "@/lib/trail-data";
import { INK, mysteryTexture, numberTexture } from "./paperTextures";

type Props = { stop: MuralSpot; number: number; selected: boolean; popDelay: number; onTap: () => void };

// springy pop: 0 → overshoot → settle at 1
function spring(t: number) {
  if (t <= 0) return 0;
  return 1 - Math.exp(-6 * t) * Math.cos(9 * t);
}

export default function PopStop({ stop, number, selected, popDelay, onTap }: Props) {
  const [x, z] = stop.position;
  const root = useRef<Group>(null);
  const cutout = useRef<Group>(null);
  const started = useRef<number | null>(null);
  const size = useRef(1);
  const mystery = useMemo(() => mysteryTexture(number), [number]);
  const badge = useMemo(() => numberTexture(number), [number]);

  useFrame(({ clock, camera }, delta) => {
    if (!root.current) return;
    if (started.current === null) started.current = clock.elapsedTime;
    const t = clock.elapsedTime - started.current;
    const pop = spring(t - popDelay);
    // grow with camera distance so stops stay visible when zoomed out
    const distance = Math.hypot(camera.position.x - x, camera.position.y, camera.position.z - z);
    const wanted = Math.min(3, Math.max(1, distance / 45)) * (selected ? 1.25 : 1);
    size.current += (wanted - size.current) * Math.min(1, delta * 6);
    root.current.scale.setScalar(Math.max(0.0001, size.current * pop));
    if (cutout.current) cutout.current.rotation.z = Math.sin(clock.elapsedTime * 1.8 + x) * 0.06 + (selected ? Math.sin(clock.elapsedTime * 8) * 0.05 : 0);
  });

  function tap(e: ThreeEvent<MouseEvent>) {
    e.stopPropagation();
    if (e.delta > 6) return;
    onTap();
  }

  return (
    <group position={[x, 0, z]}>
      <group ref={root} scale={0.0001} onClick={tap}>
        {/* soft shadow on the page */}
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.07, 0]}>
          <circleGeometry args={[1.5, 24]} />
          <meshBasicMaterial color={INK} transparent opacity={0.18} depthWrite={false} />
        </mesh>

        {stop.collected ? (
          <>
            {/* paper pedestal */}
            <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[1.35, 1.5, 0.5, 28]} />
              <meshLambertMaterial color="#FFF4D6" />
            </mesh>
            <mesh position={[0, 0.5, 0]} rotation-x={-Math.PI / 2}>
              <ringGeometry args={[1.15, 1.35, 32]} />
              <meshBasicMaterial color="#D9A441" />
            </mesh>
            <group position={[0, 0.5, 0]} scale={0.75}>
              <Critter character={stop.character} color={stop.color} bellyColor={stop.bellyColor} lookAround onTap={onTap} />
            </group>
            <Billboard position={[0, 3.6, 0]}>
              <mesh>
                <planeGeometry args={[1.3, 1.3]} />
                <meshBasicMaterial map={badge} transparent depthWrite={false} />
              </mesh>
            </Billboard>
          </>
        ) : (
          <Billboard lockX lockZ>
            {/* stick */}
            <mesh position={[0, 0.7, -0.02]} castShadow>
              <boxGeometry args={[0.12, 1.4, 0.06]} />
              <meshLambertMaterial color="#8B6B4A" />
            </mesh>
            {/* the cardboard cutout (front and a plain cardboard back) */}
            <group ref={cutout} position={[0, 1.2, 0]}>
              <mesh position={[0, 1.3, 0]} castShadow>
                <planeGeometry args={[2.4, 3]} />
                <meshBasicMaterial map={mystery} transparent alphaTest={0.5} side={DoubleSide} />
              </mesh>
            </group>
          </Billboard>
        )}
      </group>
    </group>
  );
}
