"use client";

// "You are here": a blue dot with a ripple spreading out from it.
// Tap the ground and it walks there (later it follows the phone's GPS instead).
// A little flag marks where you're heading.

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group, Mesh, MeshStandardMaterial } from "three";
import { WALK_SPEED, player } from "./player";

export default function PlayerMarker() {
  const root = useRef<Group>(null);
  const ripple = useRef<Mesh>(null);
  const dot = useRef<Mesh>(null);
  const flag = useRef<Group>(null);

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    let walking = false;

    // walk towards the tapped spot
    if (player.target) {
      const toTarget = player.target.clone().sub(player.position);
      toTarget.y = 0;
      const distance = toTarget.length();
      if (distance < 0.1) {
        player.target = null;
      } else {
        player.position.add(toTarget.multiplyScalar(Math.min(1, (WALK_SPEED * delta) / distance)));
        walking = true;
      }
    }

    if (root.current) root.current.position.copy(player.position);
    // bob up and down while walking
    if (dot.current) dot.current.position.y = 0.62 + (walking ? Math.abs(Math.sin(t * 10)) * 0.18 : 0);

    // the ripple grows and fades, every 2 seconds
    if (ripple.current) {
      const progress = (t % 2) / 2;
      const size = 0.6 + progress * 2.4;
      ripple.current.scale.set(size, size, 1);
      (ripple.current.material as MeshStandardMaterial).opacity = 0.6 * (1 - progress);
    }

    // destination flag
    if (flag.current) {
      flag.current.visible = player.target !== null;
      if (player.target) {
        flag.current.position.set(player.target.x, 0, player.target.z);
        flag.current.rotation.y = t * 2;
      }
    }
  });

  return (
    <>
      <group ref={root}>
        <mesh ref={ripple} rotation-x={-Math.PI / 2} position={[0, 0.08, 0]}>
          <ringGeometry args={[0.8, 1, 48]} />
          <meshStandardMaterial color="#2F80ED" transparent opacity={0.6} />
        </mesh>
        <mesh position={[0, 0.25, 0]} scale={[1, 0.55, 1]} castShadow>
          <sphereGeometry args={[0.55, 32, 32]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh ref={dot} position={[0, 0.62, 0]}>
          <sphereGeometry args={[0.42, 32, 32]} />
          <meshStandardMaterial color="#2F80ED" emissive="#2F80ED" emissiveIntensity={0.5} />
        </mesh>
      </group>

      <group ref={flag} visible={false}>
        <mesh position={[0, 0.6, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 1.2, 6]} />
          <meshStandardMaterial color="#1F3B2C" />
        </mesh>
        <mesh position={[0.22, 1.05, 0]}>
          <boxGeometry args={[0.42, 0.26, 0.02]} />
          <meshStandardMaterial color="#2F80ED" emissive="#2F80ED" emissiveIntensity={0.4} />
        </mesh>
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.07, 0]}>
          <ringGeometry args={[0.3, 0.45, 24]} />
          <meshBasicMaterial color="#2F80ED" transparent opacity={0.7} />
        </mesh>
      </group>
    </>
  );
}
