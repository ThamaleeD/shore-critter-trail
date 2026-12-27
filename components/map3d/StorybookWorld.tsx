"use client";

// The North Shore as a pop-up 3D map (real streets and buildings from OpenStreetMap), in real-world colours:
//  - grassy ground, grey asphalt roads with pale sidewalks and a yellow centre line on the main roads
//  - buildings and trees that POP UP out of the ground when the map opens
//  - a blue river with sandy banks and light ripples drifting downstream
//  - trees sway gently

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BufferAttribute,
  ConeGeometry,
  CylinderGeometry,
  EdgesGeometry,
  IcosahedronGeometry,
  InstancedMesh,
  LineBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  Path,
  ShaderMaterial,
  Shape,
  Vector2,
  Color,
  CanvasTexture,
  RepeatWrapping,
  SRGBColorSpace,
  type Material,
  type BufferGeometry,
} from "three";
import { MAP, type Area, type Pt } from "@/lib/north-shore-map";
import { buildingGeometry, growDelay, ribbonGeometry, treePositions } from "../three/map/buildGeometry";
import { mapUniforms } from "../three/map/sky";
import { PAPER } from "./paperTextures";

// grass: a speckle of greens so the ground isn't one flat colour
function grassTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#93B36E";
  g.fillRect(0, 0, 256, 256);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) {
    const shade = rnd();
    g.fillStyle = shade > 0.5 ? `rgba(70,110,45,${0.08 + rnd() * 0.12})` : `rgba(200,215,140,${0.06 + rnd() * 0.1})`;
    g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 3, 1 + rnd() * 3);
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = SRGBColorSpace;
  return t;
}

function toShape(area: Area) {
  const shape = new Shape(area.outer.map(([x, z]) => new Vector2(x, -z)));
  shape.holes.push(...area.holes.map((h) => new Path(h.map(([x, z]) => new Vector2(x, -z)))));
  return shape;
}

// The "pop up" effect: things spring up out of the page (with a little overshoot), rippling out from the middle.
const POP = /* glsl */ `
  float popT = clamp((uGrow - delay) * 2.2, 0.0, 1.0);
  float pop = 1.0 + 2.70158 * pow(popT - 1.0, 3.0) + 1.70158 * pow(popT - 1.0, 2.0); // ease-out-back
`;

function popMaterial<T extends Material>(material: T, mode: "attribute" | "instanced", wind = false): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGrow = mapUniforms.uGrow;
    shader.uniforms.uTime = mapUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
         uniform float uGrow; uniform float uTime;
         ${mode === "attribute" ? "attribute float aDelay;" : ""}`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         ${mode === "instanced" ? "vec4 origin = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); float delay = min(1.0, length(origin.xz - vec2(-35.0, 0.0)) / 190.0);" : "float delay = aDelay;"}
         ${POP}
         ${mode === "instanced" ? "transformed *= max(pop, 0.0);" : "transformed.y *= max(pop, 0.0);"}
         ${wind ? "transformed.x += sin(uTime * 1.5 + origin.x * 0.35 + origin.z * 0.25) * 0.08 * (position.y + 1.0);" : ""}`,
      );
  };
  return material;
}

// water: river blue, with light ripple streaks drifting along and a soft shimmer
function waterMaterial() {
  return new ShaderMaterial({
    uniforms: { uTime: mapUniforms.uTime, uBase: { value: new Color("#3F80AD") }, uInk: { value: new Color("#B7DDF0") } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uBase; uniform vec3 uInk;
      varying vec3 vWorld;
      void main() {
        vec2 p = vWorld.xz;
        // rows of short wavy dashes that drift slowly downstream
        float row = p.y / 2.2;
        float id = floor(row);
        float x = p.x + uTime * 0.6 + sin(id * 12.9) * 8.0;
        float wave = fract(row) - 0.5 - sin(x * 1.4) * 0.12;
        float dash = step(0.35, fract(x / 6.0 + id * 0.37)) * step(fract(x / 6.0 + id * 0.37), 0.75);
        float mark = (1.0 - smoothstep(0.02, 0.07, abs(wave))) * dash;
        float shimmer = 0.04 * sin(p.x * 0.3 + uTime) * sin(p.y * 0.25 - uTime * 0.8);
        vec3 color = mix(uBase + shimmer, uInk, mark * 0.35);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function Instances({ items, geometry, material }: { items: { x: number; y: number; z: number; s: number; sy?: number; rot?: number }[]; geometry: BufferGeometry; material: Material }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const o = new Object3D();
    items.forEach((it, i) => {
      o.position.set(it.x, it.y, it.z);
      o.rotation.set(0, it.rot ?? 0, 0);
      o.scale.set(it.s, it.sy ?? it.s, it.s);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [items]);
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} castShadow receiveShadow frustumCulled={false} />;
}

const ROADS = [
  // "ink" = the pale sidewalk/curb edge, "fill" = the asphalt
  { kind: "service", ink: 0.75, fill: 0.55, color: "#7C7F83", y: 0.03 },
  { kind: "street", ink: 1.2, fill: 0.9, color: "#6C6F74", y: 0.04 },
  { kind: "major", ink: 2.0, fill: 1.6, color: "#5C5F64", y: 0.05 },
] as const;

export default function StorybookWorld({ keepClear }: { keepClear: Pt[] }) {
  const grass = useMemo(() => {
    const t = grassTexture();
    t.repeat.set(70, 70);
    return t;
  }, []);
  const water = useMemo(() => MAP.water.map(toShape), []);
  const parks = useMemo(() => MAP.parks.map(toShape), []);
  const waterMat = useMemo(() => waterMaterial(), []);

  // ink outlines along the river banks and park edges
  const shoreline = useMemo(() => ribbonGeometry(MAP.water.flatMap((w) => [w.outer, ...w.holes]).map((p) => ({ p: [...p, p[0]], w: 1.1 })), 0.018), []);
  const parkEdge = useMemo(() => ribbonGeometry(MAP.parks.map((a) => ({ p: [...a.outer, a.outer[0]], w: 0.18 })), 0.02), []);
  const paths = useMemo(() => ribbonGeometry(MAP.roads.filter((r) => r.k === "path"), 0.022), []);

  const roads = useMemo(
    () =>
      ROADS.map((r) => {
        const lines = MAP.roads.filter((rd) => rd.k === r.kind).map((rd) => ({ p: rd.p, w: 0 }));
        return {
          ...r,
          ink: ribbonGeometry(lines, r.y - 0.005, r.ink),
          fill: ribbonGeometry(lines, r.y, r.fill),
          centre: r.kind === "major" ? ribbonGeometry(lines, r.y + 0.004, 0.09) : null, // yellow centre line
        };
      }),
    [],
  );

  // paper buildings + their inked edges (both pop up together)
  const buildings = useMemo(() => {
    const geo = buildingGeometry(MAP.buildings, keepClear);
    const edges = new EdgesGeometry(geo, 25);
    const pos = edges.getAttribute("position");
    const delays = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) delays[i] = growDelay(pos.getX(i), pos.getZ(i));
    edges.setAttribute("aDelay", new BufferAttribute(delays, 1));
    return {
      geo,
      edges,
      mat: popMaterial(new MeshLambertMaterial({ vertexColors: true }), "attribute"),
      edgeMat: popMaterial(new LineBasicMaterial({ color: "#3B3B3B", transparent: true, opacity: 0.16 }), "attribute"),
    };
  }, [keepClear]);

  // paper trees: a mix of round trees and pointy pines
  const trees = useMemo(() => {
    const spots = treePositions(keepClear);
    const pineGeo = new ConeGeometry(0.75, 1.9, 6);
    pineGeo.translate(0, 1.25, 0);
    const roundGeo = new IcosahedronGeometry(0.75, 0);
    roundGeo.translate(0, 1.35, 0);
    const trunkGeo = new CylinderGeometry(0.08, 0.12, 0.8, 5);
    trunkGeo.translate(0, 0.4, 0);
    const pines = spots.filter((_, i) => i % 3 === 0);
    const rounds = spots.filter((_, i) => i % 3 !== 0);
    return {
      pineGeo,
      roundGeo,
      trunkGeo,
      pines: pines.map((t) => ({ x: t.x, y: 0, z: t.z, s: t.s * 0.8 })),
      rounds: rounds.map((t, i) => ({ x: t.x, y: 0, z: t.z, s: t.s * 0.8, rot: i })),
      trunks: spots.map((t) => ({ x: t.x, y: 0, z: t.z, s: t.s * 0.8 })),
      pineMat: popMaterial(new MeshLambertMaterial({ color: "#3F6B35", flatShading: true }), "instanced", true),
      roundMat: popMaterial(new MeshLambertMaterial({ color: "#5E8C3A", flatShading: true }), "instanced", true),
      trunkMat: popMaterial(new MeshLambertMaterial({ color: "#6B4F36" }), "instanced"),
    };
  }, [keepClear]);

  // open the pop-up book: everything springs up over the first couple of seconds
  useEffect(() => {
    mapUniforms.uGrow.value = -0.4;
  }, []);
  useFrame((_, delta) => {
    mapUniforms.uTime.value += delta;
    if (mapUniforms.uGrow.value < 2) mapUniforms.uGrow.value = Math.min(2, mapUniforms.uGrow.value + delta * 0.7);
  });

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[800, 800]} />
        <meshLambertMaterial map={grass} />
      </mesh>

      <mesh rotation-x={-Math.PI / 2} position={[0, 0.015, 0]} material={waterMat}>
        <shapeGeometry args={[water, 6]} />
      </mesh>
      <mesh geometry={shoreline}>
        <meshLambertMaterial color="#D9C9A0" />
      </mesh>

      <mesh rotation-x={-Math.PI / 2} position={[0, 0.012, 0]} receiveShadow>
        <shapeGeometry args={[parks]} />
        <meshLambertMaterial color="#79AA58" />
      </mesh>
      <mesh geometry={parkEdge}>
        <meshBasicMaterial color="#5C8C45" />
      </mesh>
      <mesh geometry={paths}>
        <meshLambertMaterial color="#D2C3A1" />
      </mesh>

      {roads.map((r) => (
        <group key={r.kind}>
          <mesh geometry={r.ink}>
            <meshLambertMaterial color="#CFCBC2" />
          </mesh>
          <mesh geometry={r.fill} receiveShadow>
            <meshLambertMaterial color={r.color} />
          </mesh>
          {r.centre && (
            <mesh geometry={r.centre}>
              <meshBasicMaterial color="#E6C14A" />
            </mesh>
          )}
        </group>
      ))}

      <mesh geometry={buildings.geo} material={buildings.mat} castShadow receiveShadow />
      <lineSegments geometry={buildings.edges} material={buildings.edgeMat} />

      <Instances items={trees.trunks} geometry={trees.trunkGeo} material={trees.trunkMat} />
      <Instances items={trees.pines} geometry={trees.pineGeo} material={trees.pineMat} />
      <Instances items={trees.rounds} geometry={trees.roundGeo} material={trees.roundMat} />
    </group>
  );
}

export { PAPER };
