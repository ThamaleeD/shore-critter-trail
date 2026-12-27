"use client";

// Sky colour, sunlight, moonlight and fog, following the time of day.
// The sun's shadow area follows the camera, so shadows stay sharp wherever you look.

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, type DirectionalLight, type HemisphereLight, type Fog } from "three";
import type { MapControls as MapControlsImpl } from "three-stdlib";
import { SKY_COLORS, currentLocalHour, mapUniforms, sky, updateSky } from "./sky";

const SUN_WHITE = new Color("#FFF6E8");
const SUN_ORANGE = new Color("#FF9A5C");
const MOON_BLUE = new Color("#8FA6FF");

export default function DayNight() {
  const sun = useRef<DirectionalLight>(null);
  const hemi = useRef<HemisphereLight>(null);
  const skyColor = useRef(new Color());
  const lightColor = useRef(new Color());

  useFrame((state, delta) => {
    mapUniforms.uTime.value += delta;
    updateSky(sky.live ? currentLocalHour() : sky.hour);

    // sky: day blue → sunset orange → night navy
    const c = skyColor.current.copy(SKY_COLORS.day).lerp(SKY_COLORS.night, sky.night).lerp(SKY_COLORS.dusk, sky.dusk * 0.65);
    if (state.scene.background instanceof Color) state.scene.background.copy(c);
    const fog = state.scene.fog as Fog | null;
    if (fog) fog.color.copy(c);

    // sunlight (or moonlight), aimed at whatever the camera is looking at
    const controls = state.controls as unknown as MapControlsImpl | null;
    if (sun.current && controls) {
      const target = controls.target;
      const direction = sky.night > 0.5 ? { x: -0.4, y: 0.85, z: 0.3 } : sky.sunDirection;
      sun.current.position.set(target.x + direction.x * 90, direction.y * 90, target.z + direction.z * 90);
      sun.current.target.position.copy(target);
      sun.current.target.updateMatrixWorld();
      sun.current.intensity = 1.7 * (1 - sky.night) + 0.35 * sky.night;
      sun.current.color.copy(lightColor.current.copy(SUN_WHITE).lerp(SUN_ORANGE, sky.dusk * 0.8).lerp(MOON_BLUE, sky.night));
    }
    if (hemi.current) {
      hemi.current.intensity = 1.05 * (1 - sky.night) + 0.28 * sky.night;
      hemi.current.color.copy(c).lerp(SUN_WHITE, 0.5);
    }
  });

  return (
    <>
      <color attach="background" args={["#CFE8F2"]} />
      <fog attach="fog" args={["#CFE8F2", 110, 260]} />
      <hemisphereLight ref={hemi} args={["#ffffff", "#8FB58A", 1.05]} />
      <directionalLight
        ref={sun}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-70}
        shadow-camera-right={70}
        shadow-camera-top={70}
        shadow-camera-bottom={-70}
        shadow-camera-near={1}
        shadow-camera-far={220}
        shadow-bias={-0.0004}
      />
    </>
  );
}
