"use client";

// Cars driving the real main roads, each in its own lane.
// They slow down and stop now and then (like at lights), then pull away again.
// At night their headlights glow.

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, MeshBasicMaterial, type Group } from "three";
import { MAP, makePolyline } from "@/lib/north-shore-map";
import { seededRandom } from "./buildGeometry";
import { sky } from "./sky";

const CAR_COLORS = ["#E05A47", "#3F7CC4", "#F2C14E", "#5BAA6A", "#F2F2F2", "#8A6FC4", "#3A3F47"];
const CAR_SPACING = 22; // roughly one car every 220 m

// one shared headlight-beam material for every car, brightened at night
const headlightBeam = new MeshBasicMaterial({ color: "#FFE7A8", transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending });

type Car = { route: ReturnType<typeof makePolyline>; distance: number; speed: number; direction: 1 | -1; phase: number; color: string };

export default function Traffic() {
  const cars = useMemo(() => {
    const random = seededRandom(5);
    const list: Car[] = [];
    for (const points of Object.values(MAP.routes)) {
      const route = makePolyline(points);
      const count = Math.max(2, Math.round(route.total / CAR_SPACING));
      for (let i = 0; i < count; i++) {
        list.push({
          route,
          distance: (route.total / count) * i,
          speed: 3.5 + random() * 2,
          direction: i % 2 === 0 ? 1 : -1,
          phase: random() * 10,
          color: CAR_COLORS[Math.floor(random() * CAR_COLORS.length)],
        });
      }
    }
    return list;
  }, []);
  const distances = useRef(cars.map((c) => c.distance));
  const refs = useRef<(Group | null)[]>([]);

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    headlightBeam.opacity = sky.night * 0.55;
    cars.forEach((car, i) => {
      const group = refs.current[i];
      if (!group) return;
      // stop-and-go: speed rises and falls smoothly, sometimes to a full stop
      const wave = Math.sin(t * 0.22 + car.phase);
      const throttle = Math.min(1, Math.max(0, (wave + 0.35) / 0.7));
      distances.current[i] += car.direction * car.speed * throttle * delta;
      const spot = car.route.at(distances.current[i]);
      const lane = 0.38 * car.direction; // keep right
      group.position.set(spot.x - Math.sin(spot.angle) * lane, 0, spot.z + Math.cos(spot.angle) * lane);
      group.rotation.y = -spot.angle + (car.direction === -1 ? Math.PI : 0);
    });
  });

  return (
    <group>
      {cars.map((car, i) => (
        <group key={i} ref={(g) => { refs.current[i] = g; }}>
          <mesh position={[0, 0.2, 0]} castShadow>
            <boxGeometry args={[0.8, 0.24, 0.42]} />
            <meshStandardMaterial color={car.color} roughness={0.35} metalness={0.2} />
          </mesh>
          <mesh position={[-0.06, 0.39, 0]} castShadow>
            <boxGeometry args={[0.42, 0.18, 0.36]} />
            <meshStandardMaterial color="#CFE3EE" roughness={0.15} />
          </mesh>
          {/* headlights and tail lights */}
          {[-0.13, 0.13].map((zz) => (
            <group key={zz}>
              <mesh position={[0.41, 0.22, zz]}>
                <boxGeometry args={[0.02, 0.06, 0.08]} />
                <meshBasicMaterial color="#FFF6D0" />
              </mesh>
              <mesh position={[-0.41, 0.22, zz]}>
                <boxGeometry args={[0.02, 0.06, 0.08]} />
                <meshBasicMaterial color="#FF3B30" />
              </mesh>
            </group>
          ))}
          {/* headlight beam on the road (only shows at night) */}
          <mesh position={[1.3, 0.08, 0]} rotation-x={-Math.PI / 2} material={headlightBeam}>
            <planeGeometry args={[1.8, 0.7]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
