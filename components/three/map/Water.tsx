"use client";

// Moving river water. A tiny "shader" (a program that runs on the graphics chip for every pixel)
// mixes two blues in rolling waves, adds drifting sparkles, and darkens at night
// (with the moon's shimmer still glinting on top).

import { useMemo } from "react";
import { Color, ShaderMaterial, type Shape } from "three";
import { mapUniforms } from "./sky";

const vertexShader = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uNight;
  uniform vec3 uDeep;
  uniform vec3 uLight;
  uniform vec3 uNightDeep;
  varying vec3 vWorld;
  void main() {
    vec2 p = vWorld.xz;
    // the river flows: waves drift along it
    float waveA = sin(p.x * 0.55 + uTime * 0.9 + sin(p.y * 0.4) * 1.5);
    float waveB = sin(p.y * 0.8 - uTime * 0.7 + p.x * 0.3);
    float waveC = sin((p.x + p.y) * 1.7 + uTime * 1.6) * 0.3;
    vec3 day = mix(uDeep, uLight, (waveA + waveB + waveC) * 0.22 + 0.5);
    vec3 night = mix(uNightDeep, uNightDeep * 1.8, (waveA + waveB) * 0.25 + 0.5);
    vec3 color = mix(day, night, uNight);
    float sparkle = smoothstep(0.94, 1.0, sin(p.x * 2.3 + uTime * 1.7) * sin(p.y * 2.1 - uTime * 1.3));
    color += sparkle * mix(0.4, 0.25, uNight);
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export default function Water({ shapes }: { shapes: Shape[] }) {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          uTime: mapUniforms.uTime,
          uNight: mapUniforms.uNight,
          uDeep: { value: new Color("#5E9CC4") },
          uLight: { value: new Color("#9FD0E8") },
          uNightDeep: { value: new Color("#14304A") },
        },
      }),
    [],
  );

  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, 0]} material={material}>
      <shapeGeometry args={[shapes, 6]} />
    </mesh>
  );
}
