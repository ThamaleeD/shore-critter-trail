// The real North Shore layout, from OpenStreetMap.
// Map data © OpenStreetMap contributors (ODbL): the map must show that credit.
// The data file is made by scripts/build-north-shore-map.mjs (1 map unit = 10 metres; north is "up").

import raw from "./north-shore-osm.json";

export type Pt = [number, number]; // [x, z] in map units

export type RoadKind = "major" | "street" | "service" | "path";
export type Road = { n: string; k: RoadKind; w: number; p: Pt[]; b: number };
export type Building = { p: Pt[]; h: number; t: string };
export type Area = { n?: string; outer: Pt[]; holes: Pt[][] };

type MapData = {
  credit: string;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  roads: Road[];
  buildings: Building[];
  water: Area[];
  parks: Area[];
  trees: Pt[];
  routes: Record<string, Pt[]>;
};

export const MAP = raw as unknown as MapData;
export const MAP_CREDIT = MAP.credit;

// The part of the map you can pan around (a little inside the edges).
export const PAN_BOUNDS = {
  minX: MAP.bounds.minX + 10,
  maxX: MAP.bounds.maxX - 10,
  minZ: MAP.bounds.minZ + 10,
  maxZ: MAP.bounds.maxZ - 10,
};
// Where the camera starts: the middle of the North Shore.
export const MAP_HOME: Pt = [-35, 0];

// ---------- small geometry helpers ----------

export function pointInPolygon([x, z]: Pt, polygon: Pt[]) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, zi] = polygon[i];
    const [xj, zj] = polygon[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function closestOnSegment([px, pz]: Pt, [ax, az]: Pt, [bx, bz]: Pt) {
  const dx = bx - ax;
  const dz = bz - az;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lengthSq));
  const x = ax + t * dx;
  const z = az + t * dz;
  return { distance: Math.hypot(px - x, pz - z), x, z };
}

// The closest drivable road to a point: how far its edge is, which way it runs, and the closest point on it.
export function nearestRoad(point: Pt) {
  let best = { distance: Infinity, angle: 0, kind: "street" as RoadKind, closest: [0, 0] as Pt, name: "" };
  for (const road of MAP.roads) {
    if (road.k === "path") continue;
    for (let i = 0; i < road.p.length - 1; i++) {
      const a = road.p[i];
      const b = road.p[i + 1];
      const hit = closestOnSegment(point, a, b);
      const d = hit.distance - road.w / 2;
      if (d < best.distance) {
        best = { distance: d, angle: Math.atan2(b[1] - a[1], b[0] - a[0]), kind: road.k, closest: [hit.x, hit.z], name: road.n };
      }
    }
  }
  return best;
}

// Walk along a line: give a distance, get back where you are and which way you're facing.
export function makePolyline(points: Pt[]) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  const total = lengths[lengths.length - 1];
  function at(distance: number) {
    const d = ((distance % total) + total) % total;
    let i = 1;
    while (i < lengths.length - 1 && lengths[i] < d) i++;
    const [ax, az] = points[i - 1];
    const [bx, bz] = points[i];
    const t = (d - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, angle: Math.atan2(bz - az, bx - ax) };
  }
  return { total, at };
}

// A point part-way along a named main road (t = 0 at one end, 1 at the other),
// optionally pushed sideways off the road by `side` units (+ = one side, − = the other).
export function placeOnRoute(name: string, t: number, side = 0): Pt {
  const route = MAP.routes[name];
  if (!route) throw new Error(`No route called ${name}`);
  const line = makePolyline(route);
  const spot = line.at(line.total * t);
  return [spot.x - Math.sin(spot.angle) * side, spot.z + Math.cos(spot.angle) * side];
}

// Snap a rough point onto the nearest street.
export function snapToStreet(point: Pt): Pt {
  return nearestRoad(point).closest;
}

function centroid(points: Pt[]): Pt {
  const sum = points.reduce((acc, [x, z]) => [acc[0] + x, acc[1] + z], [0, 0]);
  return [sum[0] / points.length, sum[1] / points.length];
}

// ---------- name tags on the map ----------
function routeMiddle(name: string): Pt {
  return placeOnRoute(name, 0.5);
}
const mcdonald = MAP.parks.find((p) => p.n === "McDonald Park");

export const LABELS: { text: string; position: Pt; kind: "road" | "water" | "park" }[] = [
  { text: "Tranquille Rd", position: placeOnRoute("Tranquille Road", 0.42), kind: "road" },
  { text: "Fortune Dr", position: routeMiddle("Fortune Drive"), kind: "road" },
  { text: "MacKenzie Ave", position: routeMiddle("MacKenzie Avenue"), kind: "road" },
  { text: "Royal Ave", position: routeMiddle("Royal Avenue"), kind: "road" },
  { text: "Schubert Dr", position: placeOnRoute("Schubert Drive", 0.35), kind: "road" },
  { text: "Overlanders Bridge", position: routeMiddle("Overlanders Bridge"), kind: "road" },
  { text: "South Thompson River", position: [-75, 80], kind: "water" },
  { text: "North Thompson River", position: [72, -30], kind: "water" },
  ...(mcdonald ? [{ text: "McDonald Park", position: centroid(mcdonald.outer), kind: "park" as const }] : []),
];
