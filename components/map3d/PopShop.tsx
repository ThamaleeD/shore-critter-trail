"use client";

// A shop on the pop-up map: a round paper sign on a post, bobbing gently and always facing you.

import { useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Billboard } from "@react-three/drei";
import type { Group } from "three";
import type { Shop } from "@/lib/trail-data";
import { shopTexture } from "./paperTextures";

export default function PopShop({ shop, selected, onTap }: { shop: Shop; selected: boolean; onTap: () => void }) {
  const [x, z] = shop.position;
  const sign = useRef<Group>(null);
  const texture = useMemo(() => shopTexture(shop.icon, shop.awning), [shop.icon, shop.awning]);
  useFrame(({ clock, camera }) => {
    if (!sign.current) return;
    const distance = Math.hypot(camera.position.x - x, camera.position.y, camera.position.z - z);
    const s = Math.min(2.6, Math.max(0.9, distance / 50)) * (selected ? 1.3 : 1);
    sign.current.scale.setScalar(s);
    sign.current.position.y = Math.sin(clock.elapsedTime * 2 + x) * 0.1;
  });
  function tap(e: ThreeEvent<MouseEvent>) {
    e.stopPropagation();
    if (e.delta > 6) return;
    onTap();
  }
  return (
    <group position={[x, 0, z]} onClick={tap}>
      <group ref={sign}>
        <mesh position={[0, 0.8, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.06, 1.6, 6]} />
          <meshLambertMaterial color="#8B6B4A" />
        </mesh>
        <Billboard position={[0, 2.1, 0]}>
          <mesh>
            <circleGeometry args={[0.85, 32]} />
            <meshBasicMaterial map={texture} transparent />
          </mesh>
        </Billboard>
      </group>
    </group>
  );
}
