"use client";

// One mural spot on the map: a glowing ring on the ground, and its critter roaming around it.
//  - The critter wanders around its spot, stopping now and then, always facing where it's going.
//  - When you walk close, it stops, turns to face you and does a happy jump.
//  - Not collected yet → it's a grey mystery critter, with a soft beam of light above the spot.
//  - The whole spot grows as you zoom out, so critters are easy to see from far away.

import { useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import type { Group, Mesh, MeshBasicMaterial } from "three";
import Critter from "../Critter";
import type { MuralSpot } from "@/lib/trail-data";
import { NOTICE_DISTANCE, player } from "./player";

const MYSTERY_GREY = "#9AA5A0";
const WANDER_RADIUS = 1.6;
const CRITTER_SIZE = 1.0; // critter size when you're zoomed in close

type SpotMarkerProps = {
  spot: MuralSpot;
  selected: boolean;
  onSelect: (id: string) => void;
};

// A smooth looping path around the spot (a wobbly figure-eight).
function wanderOffset(time: number, seed: number) {
  return {
    x: Math.sin(time * 0.45 + seed) * WANDER_RADIUS,
    z: Math.sin(time * 0.62 + seed * 2.1) * WANDER_RADIUS * 0.8,
  };
}

export default function SpotMarker({ spot, selected, onSelect }: SpotMarkerProps) {
  const ring = useRef<Mesh>(null);
  const beam = useRef<Mesh>(null);
  const walker = useRef<Group>(null);
  const sizer = useRef<Group>(null);
  const walkTime = useRef(0);
  const noticed = useRef(false);
  const [celebrate, setCelebrate] = useState(0);
  const [x, z] = spot.position;
  const seed = x * 0.37 + z * 0.11;
  const ringColor = spot.collected ? "#F2B84B" : "#7FD1C7";

  useFrame(({ clock, camera }, delta) => {
    const t = clock.elapsedTime;

    // grow with distance: the further the camera, the bigger the spot (up to 3.5x)
    if (sizer.current) {
      const distance = Math.hypot(camera.position.x - x, camera.position.y, camera.position.z - z);
      const grow = Math.min(3.5, Math.max(1, distance / 45)) * (selected ? 1.2 : 1);
      const current = sizer.current.scale.x;
      sizer.current.scale.setScalar(current + (grow - current) * Math.min(1, delta * 6));
    }

    // the ring gently pulses; faster when selected
    if (ring.current) {
      const pulse = 1 + Math.sin(t * (selected ? 5 : 2) + x) * 0.08;
      ring.current.scale.set(pulse, pulse, 1);
    }
    if (beam.current) (beam.current.material as MeshBasicMaterial).opacity = 0.18 + Math.sin(t * 2 + x) * 0.08;

    if (!walker.current) return;
    const distanceToPlayer = Math.hypot(player.position.x - (x + walker.current.position.x), player.position.z - (z + walker.current.position.z));
    const near = distanceToPlayer < NOTICE_DISTANCE;

    // you just came close → celebrate once
    if (near && !noticed.current) setCelebrate((c) => c + 1);
    noticed.current = near;

    if (near || selected) {
      // stop and face you
      const angle = Math.atan2(player.position.x - (x + walker.current.position.x), player.position.z - (z + walker.current.position.z));
      walker.current.rotation.y = turnTowards(walker.current.rotation.y, angle, delta * 6);
      return;
    }

    // wander: walk for a while, pause for a while
    const moving = Math.sin(t * 0.35 + seed) > -0.3 ? 1 : 0;
    walkTime.current += delta * moving;
    const now = wanderOffset(walkTime.current, seed);
    const ahead = wanderOffset(walkTime.current + 0.05, seed);
    walker.current.position.set(now.x, Math.abs(Math.sin(walkTime.current * 9)) * 0.12 * moving, now.z);
    if (moving) walker.current.rotation.y = turnTowards(walker.current.rotation.y, Math.atan2(ahead.x - now.x, ahead.z - now.z), delta * 8);
  });

  function tapSpot(event: ThreeEvent<MouseEvent>) {
    event.stopPropagation();
    onSelect(spot.id);
  }

  return (
    <group position={[x, 0, z]}>
     <group ref={sizer}>
      {/* a bigger invisible tap area, so the little moving critter is easy to hit */}
      <mesh position={[0, 1.2, 0]} visible={false} onClick={tapSpot}>
        <cylinderGeometry args={[WANDER_RADIUS + 1, WANDER_RADIUS + 1, 2.4, 16]} />
        <meshBasicMaterial />
      </mesh>
      {!spot.collected && (
        <mesh ref={beam} position={[0, 7, 0]}>
          <cylinderGeometry args={[0.3, 1.2, 14, 24, 1, true]} />
          <meshBasicMaterial color={ringColor} transparent opacity={0.2} depthWrite={false} />
        </mesh>
      )}
      <mesh ref={ring} rotation-x={-Math.PI / 2} position={[0, 0.08, 0]}>
        <ringGeometry args={[1.1, 1.45, 48]} />
        <meshStandardMaterial color={ringColor} emissive={ringColor} emissiveIntensity={selected ? 1.2 : 0.6} transparent opacity={0.9} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.07, 0]}>
        <circleGeometry args={[1.1, 48]} />
        <meshStandardMaterial color={ringColor} transparent opacity={0.25} />
      </mesh>

      <group ref={walker}>
        <group scale={CRITTER_SIZE}>
          <Critter
            color={spot.collected ? spot.color : MYSTERY_GREY}
            bellyColor={spot.collected ? spot.bellyColor : "#C4CCC8"}
            onTap={() => onSelect(spot.id)}
            celebrate={celebrate}
            lookAround={false}
          />
        </group>
      </group>
     </group>
    </group>
  );
}

// Turn smoothly from one angle to another, the short way round.
function turnTowards(current: number, goal: number, amount: number) {
  let diff = goal - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * Math.min(1, amount);
}
