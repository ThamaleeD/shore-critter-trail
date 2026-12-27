// Turns the real North Shore data (OpenStreetMap) into drawing instructions for an SVG picture.
// Each kind of thing (all roads of a type, all buildings, all water) becomes ONE long path,
// so the browser draws thousands of shapes as just a handful of elements.
//
// Map units: 1 unit = 10 metres. x goes east, and down the screen (y) goes south,
// so north is at the top, like a paper map.

import { MAP, type Area, type Pt } from "@/lib/north-shore-map";
import type { MuralSpot } from "@/lib/trail-data";

const r = (n: number) => Math.round(n * 10) / 10;

function ring(points: Pt[]) {
  return points.map(([x, z], i) => `${i === 0 ? "M" : "L"}${r(x)} ${r(z)}`).join("") + "Z";
}
function line(points: Pt[]) {
  return points.map(([x, z], i) => `${i === 0 ? "M" : "L"}${r(x)} ${r(z)}`).join("");
}
function areas(list: Area[]) {
  return list.map((a) => ring(a.outer) + a.holes.map(ring).join("")).join("");
}

export function buildMapDrawing() {
  const roadsOf = (kind: string) => MAP.roads.filter((rd) => rd.k === kind).map((rd) => line(rd.p)).join("");
  return {
    water: areas(MAP.water),
    parks: areas(MAP.parks),
    buildings: MAP.buildings.map((b) => ring(b.p)).join(""),
    major: roadsOf("major"),
    street: roadsOf("street"),
    service: roadsOf("service"),
    path: roadsOf("path"),
    trees: MAP.trees,
  };
}

// Put the stops in a sensible walking order: start at the one nearest you,
// then always go to the closest stop you haven't visited yet,
// then untangle any places where the trail crosses itself ("2-opt": flip a stretch if that makes the walk shorter).
export function orderStops(spots: MuralSpot[], start: Pt) {
  const left = [...spots];
  const ordered: MuralSpot[] = [];
  let here = start;
  while (left.length) {
    let best = 0;
    left.forEach((s, i) => {
      if (Math.hypot(s.position[0] - here[0], s.position[1] - here[1]) < Math.hypot(left[best].position[0] - here[0], left[best].position[1] - here[1])) best = i;
    });
    const next = left.splice(best, 1)[0];
    ordered.push(next);
    here = next.position;
  }
  const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const pts = () => [start, ...ordered.map((s) => s.position)];
  let improved = true;
  while (improved) {
    improved = false;
    const p = pts();
    for (let i = 0; i < p.length - 2; i++) {
      for (let j = i + 2; j < p.length; j++) {
        const before = dist(p[i], p[i + 1]) + (j + 1 < p.length ? dist(p[j], p[j + 1]) : 0);
        const after = dist(p[i], p[j]) + (j + 1 < p.length ? dist(p[i + 1], p[j + 1]) : 0);
        if (after < before - 0.01) {
          const flipped = ordered.slice(i, j).reverse(); // stops i..j-1 (points i+1..j)
          ordered.splice(i, j - i, ...flipped);
          improved = true;
          break;
        }
      }
      if (improved) break;
    }
  }
  return ordered;
}

// A smooth, hand-drawn-looking curve through the stops (a "Catmull-Rom" curve turned into SVG curves).
export function smoothTrail(points: Pt[]) {
  if (points.length < 2) return "";
  let d = `M${r(points[0][0])} ${r(points[0][1])}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${r(c1[0])} ${r(c1[1])} ${r(c2[0])} ${r(c2[1])} ${r(p2[0])} ${r(p2[1])}`;
  }
  return d;
}
