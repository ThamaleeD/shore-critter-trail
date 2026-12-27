"use client";

// The real North Shore (from OpenStreetMap): ground, rivers, parks, roads,
// 2,600+ buildings and thousands of trees.
//
// Animations that live here:
//  - buildings and trees grow up out of the ground in a ripple when the map opens
//  - trees sway in the wind
//  - windows light up at night, and streetlights switch on

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  IcosahedronGeometry,
  CylinderGeometry,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  Path,
  Shape,
  Vector2,
  MeshBasicMaterial,
  type Material,
} from "three";
import { MAP, type Area, type Pt } from "@/lib/north-shore-map";
import { buildingGeometry, ribbonGeometry, streetlightPositions, treePositions } from "./buildGeometry";
import { mapUniforms, sky } from "./sky";
import Water from "./Water";

// Turn an area (outline + holes) into a flat shape (shapes are drawn in x/y, then laid flat).
function toShape(area: Area) {
  const shape = new Shape(area.outer.map(([x, z]) => new Vector2(x, -z)));
  shape.holes.push(...area.holes.map((h) => new Path(h.map(([x, z]) => new Vector2(x, -z)))));
  return shape;
}

// Adds the "grow up out of the ground" effect (and optional wind sway) to a normal material.
function growingMaterial(material: MeshStandardMaterial, { instanced = false, wind = false } = {}) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGrow = mapUniforms.uGrow;
    shader.uniforms.uTime = mapUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
         uniform float uGrow;
         uniform float uTime;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         ${instanced ? "vec4 origin = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);" : "vec4 origin = vec4(0.0);"}
         float delay = ${instanced ? "min(1.0, length(origin.xz - vec2(-35.0, 0.0)) / 190.0)" : "0.0"};
         float g = clamp((uGrow - delay) * 2.5, 0.0, 1.0);
         g = 1.0 - pow(1.0 - g, 3.0);
         transformed *= g;
         ${wind ? "transformed.x += sin(uTime * 1.6 + origin.x * 0.35 + origin.z * 0.25) * 0.09 * (position.y + 1.0);" : ""}
         ${wind ? "transformed.z += cos(uTime * 1.3 + origin.x * 0.2) * 0.05 * (position.y + 1.0);" : ""}`,
      );
  };
  return material;
}

// Buildings: "grow in" + window pattern (glassy by day, some windows lit at night).
function buildingMaterial() {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGrow = mapUniforms.uGrow;
    shader.uniforms.uNight = mapUniforms.uNight;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
         attribute float aDelay; attribute float aWall; attribute float aU; attribute float aTop; attribute float aBid;
         uniform float uGrow;
         varying float vWall; varying float vU; varying float vY; varying float vTop; varying float vBid;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         float g = clamp((uGrow - aDelay) * 2.5, 0.0, 1.0);
         g = 1.0 - pow(1.0 - g, 3.0);
         vY = transformed.y; vTop = aTop; vWall = aWall; vU = aU; vBid = aBid;
         transformed.y *= g;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
         uniform float uNight;
         varying float vWall; varying float vU; varying float vY; varying float vTop; varying float vBid;`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
         if (vWall > 0.5) {
           float column = fract(vU / 0.38);
           float row = fract((vY - 0.08) / 0.32);
           float isWindow = step(0.28, column) * step(column, 0.72) * step(0.3, row) * step(row, 0.78)
                          * step(0.12, vY) * step(vY, vTop - 0.08);
           float cell = floor(vU / 0.38) * 13.0 + floor((vY - 0.08) / 0.32) * 7.0 + vBid * 3.1;
           float lit = step(0.42, fract(sin(cell) * 43758.5453));
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.55, 0.66), isWindow * 0.6 * (1.0 - uNight));
           totalEmissiveRadiance += isWindow * lit * uNight * vec3(1.0, 0.78, 0.45) * 1.5;
         }`,
      );
  };
  return material;
}

function Instances({
  items,
  geometry,
  material,
  shadows = true,
}: {
  items: { x: number; y: number; z: number; s: number; sy?: number }[];
  geometry: CylinderGeometry | IcosahedronGeometry;
  material: Material;
  shadows?: boolean;
}) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const helper = new Object3D();
    items.forEach((it, i) => {
      helper.position.set(it.x, it.y, it.z);
      helper.scale.set(it.s, it.sy ?? it.s, it.s);
      helper.updateMatrix();
      mesh.setMatrixAt(i, helper.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} castShadow={shadows} receiveShadow frustumCulled={false} />;
}

// streetlight bulbs and the warm pools of light under them (brightened at night in useFrame)
const bulbMaterial = new MeshBasicMaterial({ color: "#ffffff" });
const glowMaterial = new MeshBasicMaterial({ color: "#FFC877", transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending });

const ROAD_STYLE = {
  major: { color: "#FFFFFF", edge: "#CEC5B3", y: 0.05, edgeY: 0.04, edgeExtra: 0.35 },
  street: { color: "#F6F2EA", edge: "#D8D0C1", y: 0.045, edgeY: 0.035, edgeExtra: 0.25 },
  service: { color: "#EEE9DF", edge: null, y: 0.032, edgeY: 0, edgeExtra: 0 },
  path: { color: "#E2D6B8", edge: null, y: 0.03, edgeY: 0, edgeExtra: 0 },
} as const;

export default function MapWorld({ keepClear }: { keepClear: Pt[] }) {
  const waterShapes = useMemo(() => MAP.water.map(toShape), []);
  const parkShapes = useMemo(() => MAP.parks.map(toShape), []);

  const roads = useMemo(() => {
    return (Object.keys(ROAD_STYLE) as (keyof typeof ROAD_STYLE)[]).map((kind) => {
      const lines = MAP.roads.filter((r) => r.k === kind);
      const style = ROAD_STYLE[kind];
      return {
        kind,
        style,
        surface: ribbonGeometry(lines, style.y),
        edge: style.edge ? ribbonGeometry(lines, style.edgeY, style.edgeExtra) : null,
      };
    });
  }, []);

  const buildings = useMemo(() => buildingGeometry(MAP.buildings, keepClear), [keepClear]);
  const buildingMat = useMemo(() => buildingMaterial(), []);

  const trees = useMemo(() => treePositions(keepClear), [keepClear]);
  const treeParts = useMemo(() => {
    const trunkGeo = new CylinderGeometry(0.09, 0.13, 1, 6);
    trunkGeo.translate(0, 0.5, 0);
    const crownGeo = new IcosahedronGeometry(1, 1);
    return {
      trunkGeo,
      crownGeo,
      trunkMat: growingMaterial(new MeshStandardMaterial({ color: "#8B6B4A" }), { instanced: true }),
      crownMat: growingMaterial(new MeshStandardMaterial({ color: "#5F9E58", roughness: 0.9, flatShading: true }), { instanced: true, wind: true }),
      trunks: trees.map((t) => ({ x: t.x, y: 0, z: t.z, s: t.s, sy: t.s * 0.7 })),
      crowns: trees.map((t) => ({ x: t.x, y: t.s * 1.15, z: t.z, s: t.s * 0.62 })),
    };
  }, [trees]);

  // streetlights: poles, glowing bulbs, and warm pools of light on the road at night
  const lights = useMemo(() => streetlightPositions(), []);
  const lightParts = useMemo(() => {
    const poleGeo = new CylinderGeometry(0.03, 0.04, 1, 5);
    poleGeo.translate(0, 0.5, 0);
    return {
      poleGeo,
      bulbGeo: new IcosahedronGeometry(0.09, 0),
      glowGeo: new CylinderGeometry(1, 1, 0.01, 16),
      poleMat: growingMaterial(new MeshStandardMaterial({ color: "#5D6670" }), { instanced: true }),
      poles: lights.map((l) => ({ x: l.x, y: 0, z: l.z, s: 1, sy: 1.1 })),
      bulbs: lights.map((l) => ({ x: l.x, y: 1.12, z: l.z, s: 1 })),
      glows: lights.map((l) => ({ x: l.x, y: 0.07, z: l.z, s: 0.95, sy: 1 })),
    };
  }, [lights]);
  // start the grow-in again every time the map opens
  useEffect(() => {
    mapUniforms.uGrow.value = 0;
  }, []);

  // buildings grow up over the first few seconds; lights follow the time of day
  useFrame((_, delta) => {
    if (mapUniforms.uGrow.value < 2) mapUniforms.uGrow.value = Math.min(2, mapUniforms.uGrow.value + delta * 0.75);
    bulbMaterial.color.setRGB(0.75 + sky.night * 0.25, 0.75 + sky.night * 0.1, 0.7 - sky.night * 0.25);
    glowMaterial.opacity = sky.night * 0.16;
  });

  return (
    <group>
      {/* ground */}
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[700, 700]} />
        <meshStandardMaterial color="#C7DBB0" />
      </mesh>

      <Water shapes={waterShapes} />

      {/* parks, fields and playgrounds */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.012, 0]} receiveShadow>
        <shapeGeometry args={[parkShapes]} />
        <meshStandardMaterial color="#B2DA9C" />
      </mesh>

      {/* roads: a slightly darker edge underneath, then the road surface */}
      {roads.map((r) => (
        <group key={r.kind}>
          {r.edge && (
            <mesh geometry={r.edge} receiveShadow>
              <meshStandardMaterial color={r.style.edge ?? undefined} />
            </mesh>
          )}
          <mesh geometry={r.surface} receiveShadow>
            <meshStandardMaterial color={r.style.color} />
          </mesh>
        </group>
      ))}

      {/* all buildings, in one go */}
      <mesh geometry={buildings} material={buildingMat} castShadow receiveShadow />

      {/* trees */}
      <Instances items={treeParts.trunks} geometry={treeParts.trunkGeo} material={treeParts.trunkMat} />
      <Instances items={treeParts.crowns} geometry={treeParts.crownGeo} material={treeParts.crownMat} />

      {/* streetlights */}
      <Instances items={lightParts.poles} geometry={lightParts.poleGeo} material={lightParts.poleMat} shadows={false} />
      <Instances items={lightParts.bulbs} geometry={lightParts.bulbGeo} material={bulbMaterial} shadows={false} />
      <Instances items={lightParts.glows} geometry={lightParts.glowGeo} material={glowMaterial} shadows={false} />
    </group>
  );
}
