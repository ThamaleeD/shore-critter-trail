// Turns the map data into 3D shapes.
// Everything of one kind (all roads of a type, all buildings) is packed into ONE shape,
// so the graphics chip draws it in one go. That keeps thousands of buildings smooth on phones.

import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2 } from "three";
import { MAP, MAP_HOME, pointInPolygon, type Building, type Pt } from "@/lib/north-shore-map";

// Same seed → same "random" numbers every time.
export function seededRandom(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// How far from the middle of the North Shore (0 near, 1 far): used for the "grow in" ripple.
export const growDelay = (x: number, z: number) => Math.min(1, Math.hypot(x - MAP_HOME[0], z - MAP_HOME[1]) / 190);

// ---------- roads: flat ribbons with round joints ----------
export function ribbonGeometry(lines: { p: Pt[]; w: number }[], y: number, extraWidth = 0) {
  const positions: number[] = [];
  const indices: number[] = [];
  const addVertex = (x: number, z: number) => {
    positions.push(x, y, z);
    return positions.length / 3 - 1;
  };
  for (const line of lines) {
    const half = (line.w + extraWidth) / 2;
    for (let i = 0; i < line.p.length - 1; i++) {
      const [ax, az] = line.p[i];
      const [bx, bz] = line.p[i + 1];
      const len = Math.hypot(bx - ax, bz - az) || 1;
      const nx = (-(bz - az) / len) * half;
      const nz = ((bx - ax) / len) * half;
      const v0 = addVertex(ax + nx, az + nz);
      const v1 = addVertex(ax - nx, az - nz);
      const v2 = addVertex(bx + nx, bz + nz);
      const v3 = addVertex(bx - nx, bz - nz);
      indices.push(v0, v2, v1, v2, v3, v1); // counter-clockwise from above = facing up
    }
    // round joints so bends and ends look smooth
    for (const [x, z] of line.p) {
      const centre = addVertex(x, z);
      const SIDES = 8;
      const first = positions.length / 3;
      for (let s = 0; s < SIDES; s++) {
        const a = (s / SIDES) * Math.PI * 2;
        addVertex(x + Math.cos(a) * half, z + Math.sin(a) * half);
      }
      for (let s = 0; s < SIDES; s++) indices.push(centre, first + ((s + 1) % SIDES), first + s);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(new Array(positions.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setIndex(indices);
  return geometry;
}

// ---------- buildings: walls pushed up from the real outline, with roofs ----------
const HOUSE_COLORS = ["#F3E3CB", "#EBD3BF", "#DCE6EC", "#F1D8D6", "#E3EAD2", "#FBF0D9", "#E6DEEE"];
const BIG_COLORS = ["#E9E2D6", "#D9DEE2", "#EADCC8", "#DCD3C7"];
const ROOF_COLORS = ["#B8674F", "#94574A", "#6F7C89", "#68775F", "#A97E55"];
const FLAT_ROOF = "#B9B2A6";

function hexToRgb(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function polygonArea(points: Pt[]) {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, z1] = points[i];
    const [x2, z2] = points[(i + 1) % points.length];
    sum += x1 * z2 - x2 * z1;
  }
  return sum / 2;
}

export function centroidOf(points: Pt[]): Pt {
  const s = points.reduce((a, [x, z]) => [a[0] + x, a[1] + z], [0, 0]);
  return [s[0] / points.length, s[1] / points.length];
}

export function buildingGeometry(buildings: Building[], keepClear: Pt[]) {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const delay: number[] = [];
  const wall: number[] = [];
  const along: number[] = [];
  const top: number[] = [];
  const id: number[] = [];

  buildings.forEach((b, index) => {
    const pts = b.p;
    if (pts.length < 3) return;
    const [cx, cz] = centroidOf(pts);
    if (keepClear.some(([kx, kz]) => Math.hypot(kx - cx, kz - cz) < 4)) return; // make room for our shops and spots

    const area = polygonArea(pts);
    const sign = area > 0 ? 1 : -1;
    const small = Math.abs(area) < 3.2 && pts.length <= 8;
    const isHouse = small && !["commercial", "retail", "warehouse", "industrial", "apartments", "church"].includes(b.t);
    const h = b.h;
    const d = growDelay(cx, cz);
    const r = seededRandom(index + 1);
    const wallRgb = hexToRgb(isHouse ? HOUSE_COLORS[Math.floor(r() * HOUSE_COLORS.length)] : BIG_COLORS[Math.floor(r() * BIG_COLORS.length)]);
    const roofRgb = hexToRgb(isHouse ? ROOF_COLORS[Math.floor(r() * ROOF_COLORS.length)] : FLAT_ROOF);

    const push = (x: number, y: number, z: number, n: number[], rgb: number[], isWall: number, u: number) => {
      pos.push(x, y, z);
      nor.push(n[0], n[1], n[2]);
      col.push(rgb[0], rgb[1], rgb[2]);
      delay.push(d);
      wall.push(isWall);
      along.push(u);
      top.push(h);
      id.push(index % 997);
    };

    // add one triangle, flipping its corner order if needed so it faces the same way as its normal
    type V = [number, number, number, number]; // x, y, z, u
    const tri = (a: V, b: V, c: V, n: number[], rgb: number[], isWall: number) => {
      const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const face = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const ordered = face[0] * n[0] + face[1] * n[1] + face[2] * n[2] < 0 ? [a, c, b] : [a, b, c];
      for (const v of ordered) push(v[0], v[1], v[2], n, rgb, isWall, v[3]);
    };

    // walls
    let u = 0;
    for (let i = 0; i < pts.length; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[(i + 1) % pts.length];
      const len = Math.hypot(bx - ax, bz - az) || 1;
      const n = [(sign * (bz - az)) / len, 0, (-sign * (bx - ax)) / len]; // points outward
      const u2 = u + len;
      tri([ax, 0, az, u], [bx, 0, bz, u2], [ax, h, az, u], n, wallRgb, 1);
      tri([ax, h, az, u], [bx, 0, bz, u2], [bx, h, bz, u2], n, wallRgb, 1);
      u = u2;
    }

    if (isHouse) {
      // hip roof: every edge slopes up to a point above the middle
      const rise = Math.min(0.42, Math.sqrt(Math.abs(area)) * 0.32);
      for (let i = 0; i < pts.length; i++) {
        const [ax, az] = pts[i];
        const [bx, bz] = pts[(i + 1) % pts.length];
        // face normal from the triangle (a, b, apex)
        const e1 = [bx - ax, 0, bz - az];
        const e2 = [cx - ax, rise, cz - az];
        let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        if (n[1] < 0) n = n.map((v) => -v);
        const l = Math.hypot(n[0], n[1], n[2]) || 1;
        n = n.map((v) => v / l);
        tri([ax, h, az, 0], [bx, h, bz, 0], [cx, h + rise, cz, 0], n, roofRgb, 0);
      }
    } else {
      // flat roof
      const contour = pts.map(([x, z]) => new Vector2(x, z));
      const faces = ShapeUtils.triangulateShape(contour, []);
      for (const [a, b2, c] of faces) {
        tri([pts[a][0], h, pts[a][1], 0], [pts[b2][0], h, pts[b2][1], 0], [pts[c][0], h, pts[c][1], 0], [0, 1, 0], roofRgb, 0);
      }
    }
  });

  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setAttribute("aDelay", new Float32BufferAttribute(delay, 1));
  g.setAttribute("aWall", new Float32BufferAttribute(wall, 1));
  g.setAttribute("aU", new Float32BufferAttribute(along, 1));
  g.setAttribute("aTop", new Float32BufferAttribute(top, 1));
  g.setAttribute("aBid", new Float32BufferAttribute(id, 1));
  g.computeBoundingSphere();
  return g;
}

// ---------- a quick lookup: "is this point inside a building?" ----------
function makeBuildingLookup(buildings: Building[]) {
  const CELL = 4;
  const grid = new Map<string, number[]>();
  buildings.forEach((b, i) => {
    const xs = b.p.map((p) => p[0]);
    const zs = b.p.map((p) => p[1]);
    for (let gx = Math.floor(Math.min(...xs) / CELL); gx <= Math.floor(Math.max(...xs) / CELL); gx++) {
      for (let gz = Math.floor(Math.min(...zs) / CELL); gz <= Math.floor(Math.max(...zs) / CELL); gz++) {
        const key = `${gx},${gz}`;
        const list = grid.get(key);
        if (list) list.push(i);
        else grid.set(key, [i]);
      }
    }
  });
  return (pt: Pt, margin = 0.6) => {
    for (const [dx, dz] of [[0, 0], [margin, 0], [-margin, 0], [0, margin], [0, -margin]]) {
      const p: Pt = [pt[0] + dx, pt[1] + dz];
      const list = grid.get(`${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`);
      if (list?.some((i) => pointInPolygon(p, buildings[i].p))) return true;
    }
    return false;
  };
}

const inWater = (pt: Pt) => MAP.water.some((w) => pointInPolygon(pt, w.outer) && !w.holes.some((h) => pointInPolygon(pt, h)));

// ---------- trees: the real mapped ones, plus park trees and yard trees along the streets ----------
export function treePositions(keepClear: Pt[]) {
  const random = seededRandom(11);
  const insideBuilding = makeBuildingLookup(MAP.buildings);
  const trees: { x: number; z: number; s: number }[] = MAP.trees.map(([x, z]) => ({ x, z, s: 0.9 + random() * 0.5 }));
  const ok = (p: Pt) =>
    !insideBuilding(p) && !inWater(p) && !keepClear.some(([kx, kz]) => Math.hypot(kx - p[0], kz - p[1]) < 2.4);

  // parks
  for (const park of MAP.parks) {
    const xs = park.outer.map((p) => p[0]);
    const zs = park.outer.map((p) => p[1]);
    const [minX, maxX, minZ, maxZ] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const tries = Math.min(80, Math.floor(((maxX - minX) * (maxZ - minZ)) / 18));
    for (let i = 0; i < tries; i++) {
      const p: Pt = [minX + random() * (maxX - minX), minZ + random() * (maxZ - minZ)];
      if (pointInPolygon(p, park.outer) && random() < 0.55 && ok(p)) trees.push({ x: p[0], z: p[1], s: 0.9 + random() * 0.6 });
    }
  }
  // yards along residential streets
  for (const road of MAP.roads) {
    if (road.k !== "street") continue;
    for (let i = 0; i < road.p.length - 1; i++) {
      const [ax, az] = road.p[i];
      const [bx, bz] = road.p[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      for (let d = 1.5; d < len; d += 3.2) {
        const t = d / len;
        const side = random() < 0.5 ? 1 : -1;
        const off = road.w / 2 + 1.1 + random() * 0.6;
        const p: Pt = [ax + (bx - ax) * t + (-(bz - az) / len) * off * side, az + (bz - az) * t + ((bx - ax) / len) * off * side];
        if (random() < 0.55 && ok(p)) trees.push({ x: p[0], z: p[1], s: 0.65 + random() * 0.45 });
      }
    }
  }
  return trees;
}

// ---------- streetlights along the bigger roads ----------
export function streetlightPositions() {
  const lights: { x: number; z: number }[] = [];
  for (const road of MAP.roads) {
    if (road.k !== "major" && road.k !== "street") continue;
    const spacing = road.k === "major" ? 4.5 : 7;
    let carry = 0;
    for (let i = 0; i < road.p.length - 1; i++) {
      const [ax, az] = road.p[i];
      const [bx, bz] = road.p[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      for (let d = carry; d < len; d += spacing) {
        const t = d / len;
        const side = lights.length % 2 === 0 ? 1 : -1;
        const off = road.w / 2 + 0.3;
        lights.push({ x: ax + (bx - ax) * t + (-(bz - az) / len) * off * side, z: az + (bz - az) * t + ((bx - ax) / len) * off * side });
      }
      carry = (carry - len) % spacing;
      if (carry < 0) carry += spacing;
    }
  }
  return lights;
}
