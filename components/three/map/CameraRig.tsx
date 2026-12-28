"use client";

// Moves the camera for you:
//  1. When the map opens, it swoops down from high in the sky in a gentle spiral
//     (while the town grows up out of the ground).
//  2. When you tap a critter or shop, it glides over so that spot is in the middle.
//  3. In "follow me" mode, it smoothly keeps you in the middle as you walk.
//  4. It stops you from dragging the map off the edge.
// If you start dragging yourself, it lets go straight away (follow mode stays on until you turn it off).
// Optional: "home" + "homeRadius" set where the opening swoop ends (e.g. framing the whole trail), and
// changing "homeKey" flies back there ("show the whole trail" button).

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils, Vector3 } from "three";
import type { MapControls as MapControlsImpl } from "three-stdlib";
import { MAP_HOME, PAN_BOUNDS, type Pt } from "@/lib/north-shore-map";
import { player } from "./player";

const INTRO_SECONDS = 3.4;
const START = { radius: 190, tilt: 0.08, turn: -1.3 }; // very high, looking almost straight down
const END = { radius: 85, tilt: 0.85, turn: 0 }; // the normal tilted view

type Props = { focus: Pt | null; home?: Pt; homeRadius?: number; homeKey?: number };

export default function CameraRig({ focus, home = MAP_HOME, homeRadius = END.radius, homeKey = 0 }: Props) {
  const controls = useThree((state) => state.controls) as unknown as MapControlsImpl | null;
  const size = useThree((state) => state.size);
  const introProgress = useRef(0);
  const gliding = useRef(false);
  const goal = useRef(new Vector3());
  const goalRadius = useRef<number | null>(null);
  // tall phone screens show less side-to-side, so pull back a bit more there
  const aspect = size.width / Math.max(1, size.height);
  const fitRadius = homeRadius * (aspect < 1 ? Math.min(1.7, 1 / aspect) : 1);

  // "show the whole trail" → fly back home
  const firstHomeKey = useRef(homeKey);
  useEffect(() => {
    if (homeKey === firstHomeKey.current) return;
    goal.current.set(home[0], 0, home[1]);
    goalRadius.current = fitRadius;
    gliding.current = true;
  }, [homeKey, home, fitRadius]);

  // a new spot was tapped → glide to it
  useEffect(() => {
    if (!focus) return;
    goal.current.set(focus[0], 0, focus[1]);
    goalRadius.current = null;
    gliding.current = true;
  }, [focus]);

  // the moment you touch the map yourself, stop the automatic moves
  useEffect(() => {
    if (!controls) return;
    const letGo = () => {
      gliding.current = false;
      introProgress.current = 1;
    };
    controls.addEventListener("start", letGo);
    return () => controls.removeEventListener("start", letGo);
  }, [controls]);

  useFrame((state, delta) => {
    const map = state.controls as unknown as MapControlsImpl | null;
    if (!map) return;
    const camera = state.camera;
    const target = map.target;

    if (introProgress.current < 1) {
      if (introProgress.current === 0) target.set(home[0], 0, home[1]);
      introProgress.current = Math.min(1, introProgress.current + delta / INTRO_SECONDS);
      const p = introProgress.current;
      const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; // ease in and out
      const offset = new Vector3().setFromSphericalCoords(
        MathUtils.lerp(START.radius, fitRadius, e),
        MathUtils.lerp(START.tilt, END.tilt, e),
        MathUtils.lerp(START.turn, END.turn, e),
      );
      camera.position.copy(target).add(offset);
    } else if (gliding.current) {
      const step = goal.current.clone().sub(target).multiplyScalar(1 - Math.exp(-delta * 3.5));
      target.add(step);
      camera.position.add(step);
      let zoomDone = true;
      if (goalRadius.current !== null) {
        const offset = camera.position.clone().sub(target);
        const len = offset.length();
        const next = MathUtils.lerp(len, goalRadius.current, 1 - Math.exp(-delta * 3.5));
        camera.position.copy(target).add(offset.multiplyScalar(next / len));
        zoomDone = Math.abs(next - goalRadius.current) < 0.3;
      }
      if (goal.current.distanceTo(target) < 0.05 && zoomDone) gliding.current = false;
    } else if (player.following) {
      const step = player.position.clone().sub(target).multiplyScalar(1 - Math.exp(-delta * 4));
      step.y = 0;
      target.add(step);
      camera.position.add(step);
    }

    // keep the map on screen
    const clampedX = MathUtils.clamp(target.x, PAN_BOUNDS.minX, PAN_BOUNDS.maxX);
    const clampedZ = MathUtils.clamp(target.z, PAN_BOUNDS.minZ, PAN_BOUNDS.maxZ);
    camera.position.x += clampedX - target.x;
    camera.position.z += clampedZ - target.z;
    target.x = clampedX;
    target.z = clampedZ;

    map.update();
  });

  return null;
}
