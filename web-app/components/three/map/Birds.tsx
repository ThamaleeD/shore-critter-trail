"use client";

// Two little flocks of birds flying lazy loops over town in a V shape, flapping as they go.
// They head home at night.

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { DoubleSide, type Group } from "three";
import { MAP_HOME } from "@/lib/north-shore-map";
import { sky } from "./sky";

const FLOCKS = [
  { radius: 45, height: 16, speed: 0.12, offset: 0, centre: [MAP_HOME[0], MAP_HOME[1]] },
  { radius: 70, height: 20, speed: -0.08, offset: 2, centre: [MAP_HOME[0] + 30, MAP_HOME[1] - 20] },
];
// V formation: the leader in front, the rest trailing behind on both sides
const V = [[0, 0], [-1, -1], [-1, 1], [-2, -2], [-2, 2], [-3, -3], [-3, 3]];

function Bird({ index }: { index: number }) {
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  useFrame(({ clock }) => {
    const flap = Math.sin(clock.elapsedTime * 9 + index) * 0.6;
    if (left.current) left.current.rotation.x = flap;
    if (right.current) right.current.rotation.x = -flap;
  });
  return (
    <group>
      <mesh>
        <boxGeometry args={[0.35, 0.08, 0.1]} />
        <meshStandardMaterial color="#3A3F47" />
      </mesh>
      <group ref={left}>
        <mesh position={[0, 0, 0.22]}>
          <planeGeometry args={[0.2, 0.4]} />
          <meshStandardMaterial color="#4A505A" side={DoubleSide} />
        </mesh>
      </group>
      <group ref={right}>
        <mesh position={[0, 0, -0.22]}>
          <planeGeometry args={[0.2, 0.4]} />
          <meshStandardMaterial color="#4A505A" side={DoubleSide} />
        </mesh>
      </group>
    </group>
  );
}

export default function Birds() {
  const flocks = useRef<(Group | null)[]>([]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    FLOCKS.forEach((f, i) => {
      const group = flocks.current[i];
      if (!group) return;
      const angle = t * f.speed + f.offset;
      group.position.set(f.centre[0] + Math.cos(angle) * f.radius, f.height + Math.sin(t * 0.5 + i) * 1.2, f.centre[1] + Math.sin(angle) * f.radius);
      // face along the direction of travel
      group.rotation.y = -angle - (f.speed > 0 ? Math.PI / 2 : -Math.PI / 2);
      group.visible = sky.night < 0.6;
    });
  });

  return (
    <group>
      {FLOCKS.map((_, i) => (
        <group key={i} ref={(g) => { flocks.current[i] = g; }}>
          {V.map(([along, across], j) => (
            <group key={j} position={[along * 0.7, Math.sin(j) * 0.2, across * 0.6]}>
              <Bird index={i * 10 + j} />
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}
