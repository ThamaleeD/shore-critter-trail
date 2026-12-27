"use client";

// A sample shop: a little storefront facing its street, with a striped awning,
// a sign, a door and windows. Tap it to see its perk. (Its floating name tag lives in TrailMap.)

import { useMemo } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import { nearestRoad } from "@/lib/north-shore-map";
import type { Shop } from "@/lib/trail-data";

type ShopMarkerProps = {
  shop: Shop;
  onSelect: (id: string) => void;
};

const W = 1.8; // width
export const SHOP_HEIGHT = 1.5;
const H = SHOP_HEIGHT; // height
const D = 1.3; // depth

export default function ShopMarker({ shop, onSelect }: ShopMarkerProps) {
  const [x, z] = shop.position;
  // turn the shop so its front (with the door) faces the nearest street
  const facing = useMemo(() => {
    const road = nearestRoad(shop.position);
    return Math.atan2(road.closest[0] - x, road.closest[1] - z);
  }, [shop.position, x, z]);

  function handleTap(event: ThreeEvent<MouseEvent>) {
    event.stopPropagation();
    onSelect(shop.id);
  }

  return (
    <group position={[x, 0, z]} rotation-y={facing} onClick={handleTap}>
      {/* building */}
      <mesh position={[0, H / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[W, H, D]} />
        <meshStandardMaterial color="#FBF4E6" roughness={0.8} />
      </mesh>
      {/* roof trim */}
      <mesh position={[0, H + 0.06, 0]} castShadow>
        <boxGeometry args={[W + 0.12, 0.12, D + 0.12]} />
        <meshStandardMaterial color={shop.awning} roughness={0.7} />
      </mesh>
      {/* sign board above the awning */}
      <mesh position={[0, H - 0.22, D / 2 + 0.02]}>
        <boxGeometry args={[W * 0.7, 0.26, 0.04]} />
        <meshStandardMaterial color={shop.awning} />
      </mesh>
      {/* striped awning, tilted out over the sidewalk */}
      <group position={[0, H * 0.62, D / 2 + 0.22]} rotation-x={0.5}>
        {Array.from({ length: 6 }, (_, i) => (
          <mesh key={i} position={[-W / 2 + W / 12 + (i * W) / 6, 0, 0]} castShadow>
            <boxGeometry args={[W / 6, 0.04, 0.5]} />
            <meshStandardMaterial color={i % 2 === 0 ? shop.awning : "#FFFFFF"} />
          </mesh>
        ))}
      </group>
      {/* door and windows */}
      <mesh position={[0, 0.32, D / 2 + 0.01]}>
        <planeGeometry args={[0.36, 0.64]} />
        <meshStandardMaterial color="#6B4E3D" />
      </mesh>
      {[-0.55, 0.55].map((wx) => (
        <mesh key={wx} position={[wx, 0.45, D / 2 + 0.01]}>
          <planeGeometry args={[0.5, 0.42]} />
          <meshPhysicalMaterial color="#BFE0F0" roughness={0.1} clearcoat={1} />
        </mesh>
      ))}

    </group>
  );
}
