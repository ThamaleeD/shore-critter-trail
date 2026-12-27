"use client";

// Real-time fur, the "shell" way (the standard trick games use for fluffy animals):
// the same body shape is drawn again ~10 times, each copy ("shell") pushed a tiny bit further out along the surface.
// Each shell only keeps little dots where hair strands are, and the dots get thinner the further out they are,
// so stacked together they look like thousands of soft, tapering hairs. Shells near the skin are darker
// (like real fur, light doesn't reach the roots), and the tips droop slightly with gravity.
//
// It's heavier to draw, so it's switched on only for close-ups (the pop-out show), not on the map.

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { MeshStandardMaterial, type BufferGeometry } from "three";

export const FUR_LAYERS = 10;

// turn fur on for every critter part inside this
export const FurContext = createContext(false);
export function FurOn({ on, children }: { on: boolean; children: ReactNode }) {
  return <FurContext.Provider value={on}>{children}</FurContext.Provider>;
}

const cache = new Map<string, MeshStandardMaterial[]>();

function furMaterials(color: string, length: number, density: number) {
  const key = `${color}|${length}|${density}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const layers: MeshStandardMaterial[] = [];
  for (let i = 1; i <= FUR_LAYERS; i++) {
    const h = i / FUR_LAYERS; // 0 = skin, 1 = hair tips
    const m = new MeshStandardMaterial({ color, roughness: 0.95 });
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\nvarying vec2 vFurUv;`)
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
           transformed += normal * ${(h * length).toFixed(4)};       // push this shell out
           transformed.y -= ${(h * h * length * 0.5).toFixed(4)};    // tips droop a little
           vFurUv = uv;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
           varying vec2 vFurUv;
           float furHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`,
        )
        .replace(
          "#include <clipping_planes_fragment>",
          `#include <clipping_planes_fragment>
           vec2 g = vFurUv * vec2(${density.toFixed(1)}, ${(density * 0.6).toFixed(1)});
           vec2 cell = floor(g);
           vec2 f = fract(g) - 0.5 + (vec2(furHash(cell + 3.1), furHash(cell + 7.7)) - 0.5) * 0.3;
           float strand = furHash(cell);                                  // how long this hair is
           if (strand < ${h.toFixed(3)} * 0.9) discard;                    // short hairs stop early
           if (length(f) > 0.62 * (1.0 - ${h.toFixed(3)} * 0.8)) discard;  // hairs taper to a point`,
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
           diffuseColor.rgb *= ${(0.74 + h * 0.34).toFixed(3)}; // darker at the roots, bright at the tips`,
        );
    };
    m.customProgramCacheKey = () => `fur-${i}-${length}-${density}`;
    layers.push(m);
  }
  cache.set(key, layers);
  return layers;
}

// The fur shells for one body part (place it right next to the part's mesh, with the same geometry).
export function Fur({ geometry, color, length = 0.04, density = 300 }: { geometry: BufferGeometry; color: string; length?: number; density?: number }) {
  const on = useContext(FurContext);
  const layers = useMemo(() => (on ? furMaterials(color, length, density) : []), [on, color, length, density]);
  return (
    <>
      {layers.map((m, i) => (
        <mesh key={i} geometry={geometry} material={m} />
      ))}
    </>
  );
}
