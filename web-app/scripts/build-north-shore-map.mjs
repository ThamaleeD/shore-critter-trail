// Turns raw OpenStreetMap data for the North Shore into a small map file the app loads.
//
// 1. Download the raw data (Overpass API) with this query, saved as a .json file:
//
//    [out:json][timeout:120][bbox:50.6790,-120.3720,50.7030,-120.3300];
//    ( way["highway"]; way["building"];
//      way["natural"="water"]; relation["natural"="water"];
//      way["waterway"="riverbank"]; relation["waterway"="riverbank"];
//      way["leisure"~"^(park|pitch|playground|garden)$"]; relation["leisure"="park"];
//      way["landuse"~"^(grass|recreation_ground|cemetery)$"]; node["natural"="tree"]; );
//    out geom;
//
// 2. Run:  node scripts/build-north-shore-map.mjs path/to/raw.json
//    It writes lib/north-shore-osm.json
//
// Map data © OpenStreetMap contributors (ODbL). The app must show that credit on the map.

import { readFileSync, writeFileSync } from "node:fs";

const [, , inputPath] = process.argv;
if (!inputPath) {
  console.error("Usage: node scripts/build-north-shore-map.mjs <raw-overpass.json>");
  process.exit(1);
}

// ---------- where the map is centred, and how big a map unit is ----------
const ORIGIN = { lat: 50.691, lon: -120.351 };
const METERS_PER_UNIT = 10;
const BOUNDS = { south: 50.679, west: -120.372, north: 50.703, east: -120.33 };

const mPerDegLat = 110540;
const mPerDegLon = 111320 * Math.cos((ORIGIN.lat * Math.PI) / 180);
const round = (n) => Math.round(n * 10) / 10;
// lat/lon → map units. East = +x, north = -z (so north is "up" on screen).
const project = ({ lat, lon }) => [
  round(((lon - ORIGIN.lon) * mPerDegLon) / METERS_PER_UNIT),
  round((-(lat - ORIGIN.lat) * mPerDegLat) / METERS_PER_UNIT),
];

const [minX, maxZ] = project({ lat: BOUNDS.south, lon: BOUNDS.west });
const [maxX, minZ] = project({ lat: BOUNDS.north, lon: BOUNDS.east });
const RECT = { minX: minX - 5, maxX: maxX + 5, minZ: minZ - 5, maxZ: maxZ + 5 };

// ---------- helpers ----------

// Cut a polygon down to the map rectangle (Sutherland–Hodgman clipping).
function clipPolygon(points) {
  const edges = [
    (p) => p[0] >= RECT.minX, (p) => p[0] <= RECT.maxX,
    (p) => p[1] >= RECT.minZ, (p) => p[1] <= RECT.maxZ,
  ];
  const cross = [
    (a, b) => intersect(a, b, 0, RECT.minX), (a, b) => intersect(a, b, 0, RECT.maxX),
    (a, b) => intersect(a, b, 1, RECT.minZ), (a, b) => intersect(a, b, 1, RECT.maxZ),
  ];
  let out = points;
  for (let e = 0; e < 4; e++) {
    const input = out;
    out = [];
    for (let i = 0; i < input.length; i++) {
      const cur = input[i];
      const prev = input[(i + input.length - 1) % input.length];
      const curIn = edges[e](cur);
      const prevIn = edges[e](prev);
      if (curIn) {
        if (!prevIn) out.push(cross[e](prev, cur));
        out.push(cur);
      } else if (prevIn) {
        out.push(cross[e](prev, cur));
      }
    }
    if (out.length === 0) break;
  }
  return out;
}
function intersect(a, b, axis, value) {
  const t = (value - a[axis]) / (b[axis] - a[axis]);
  const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  return [round(p[0]), round(p[1])];
}

const inRect = (p) => p[0] >= RECT.minX && p[0] <= RECT.maxX && p[1] >= RECT.minZ && p[1] <= RECT.maxZ;

// Keep only the parts of a line that are inside the map.
function clipLine(points) {
  const pieces = [];
  let current = [];
  for (const p of points) {
    if (inRect(p)) current.push(p);
    else if (current.length) {
      pieces.push(current);
      current = [];
    }
  }
  if (current.length) pieces.push(current);
  return pieces.filter((piece) => piece.length >= 2);
}

// Drop points that are almost in a straight line, to keep the file small.
function simplify(points, tolerance = 0.15) {
  if (points.length <= 2) return points;
  const keep = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const a = keep[keep.length - 1];
    const b = points[i];
    const c = points[i + 1];
    const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]));
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    if (area / len > tolerance) keep.push(b);
  }
  keep.push(points[points.length - 1]);
  return keep;
}

const samePoint = (a, b) => Math.abs(a[0] - b[0]) < 0.01 && Math.abs(a[1] - b[1]) < 0.01;

// Join pieces of line that share end points into longer chains (used for rings and for roads).
function stitch(pieces) {
  const remaining = pieces.map((p) => [...p]);
  const chains = [];
  while (remaining.length) {
    let chain = remaining.shift();
    let grew = true;
    while (grew) {
      grew = false;
      for (let i = 0; i < remaining.length; i++) {
        const piece = remaining[i];
        const head = chain[0];
        const tail = chain[chain.length - 1];
        if (samePoint(tail, piece[0])) chain = chain.concat(piece.slice(1));
        else if (samePoint(tail, piece[piece.length - 1])) chain = chain.concat([...piece].reverse().slice(1));
        else if (samePoint(head, piece[piece.length - 1])) chain = piece.concat(chain.slice(1));
        else if (samePoint(head, piece[0])) chain = [...piece].reverse().concat(chain.slice(1));
        else continue;
        remaining.splice(i, 1);
        grew = true;
        break;
      }
    }
    chains.push(chain);
  }
  return chains;
}

const lineLength = (pts) => pts.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);

// ---------- read the raw data ----------
const raw = JSON.parse(readFileSync(inputPath, "utf8"));
const elements = raw.elements;
const geom = (el) => (el.geometry || []).filter(Boolean).map(project);

// Roads: width in map units, and which "kind" they are drawn as.
const ROAD_TYPES = {
  primary: ["major", 1.6], secondary: ["major", 1.4], tertiary: ["major", 1.2],
  primary_link: ["major", 1.0], secondary_link: ["major", 1.0], tertiary_link: ["major", 0.9],
  residential: ["street", 0.9], unclassified: ["street", 0.9], living_street: ["street", 0.7],
  service: ["service", 0.5],
  footway: ["path", 0.3], path: ["path", 0.3], cycleway: ["path", 0.35], pedestrian: ["path", 0.5], track: ["path", 0.35],
};

const roads = [];
const roadPiecesByName = {};
const buildings = [];
const water = [];
const parks = [];
const trees = [];

function buildingHeight(tags, id) {
  if (tags.height) {
    const m = parseFloat(tags.height);
    if (!Number.isNaN(m)) return round(m / METERS_PER_UNIT);
  }
  if (tags["building:levels"]) {
    const levels = parseFloat(tags["building:levels"]);
    if (!Number.isNaN(levels)) return round((levels * 3.2 + 1) / METERS_PER_UNIT);
  }
  const wobble = ((id * 9301 + 49297) % 233280) / 233280; // a steady "random" 0–1 per building
  switch (tags.building) {
    case "garage": case "shed": case "carport": return round(0.3 + wobble * 0.1);
    case "apartments": return round(1.2 + wobble * 0.8);
    case "commercial": case "retail": case "warehouse": case "industrial": return round(0.6 + wobble * 0.5);
    case "church": return 1.2;
    default: return round(0.55 + wobble * 0.3);
  }
}

// Turn a multipolygon relation (e.g. the river) into outer rings and holes.
function relationRings(rel) {
  const outer = stitch(rel.members.filter((m) => m.type === "way" && m.role !== "inner" && m.geometry).map((m) => m.geometry.map(project)));
  const inner = stitch(rel.members.filter((m) => m.type === "way" && m.role === "inner" && m.geometry).map((m) => m.geometry.map(project)));
  return { outer, inner };
}

function addArea(list, rings, holes = [], name = "") {
  for (const ring of rings) {
    const clipped = clipPolygon(simplify(ring, 0.3));
    if (clipped.length >= 3) list.push({ n: name, outer: clipped, holes: holes.map((h) => clipPolygon(simplify(h, 0.3))).filter((h) => h.length >= 3) });
  }
}

for (const el of elements) {
  const tags = el.tags || {};
  if (el.type === "node" && tags.natural === "tree") {
    const p = project(el);
    if (inRect(p)) trees.push(p);
  } else if (el.type === "way" && tags.highway && ROAD_TYPES[tags.highway]) {
    const [kind, width] = ROAD_TYPES[tags.highway];
    for (const piece of clipLine(simplify(geom(el)))) {
      roads.push({ n: tags.name || "", k: kind, w: width, p: piece, b: tags.bridge === "yes" ? 1 : 0 });
      if (tags.name && kind !== "path") (roadPiecesByName[tags.name] ||= []).push(piece);
    }
  } else if (el.type === "way" && tags.building) {
    const pts = simplify(geom(el), 0.05);
    if (pts.length >= 4 && inRect(pts[0])) {
      if (samePoint(pts[0], pts[pts.length - 1])) pts.pop();
      buildings.push({ p: pts, h: buildingHeight(tags, el.id), t: tags.building });
    }
  } else if (el.type === "way" && (tags.natural === "water" || tags.waterway === "riverbank")) {
    addArea(water, [geom(el)]);
  } else if (el.type === "relation" && (tags.natural === "water" || tags.waterway === "riverbank")) {
    const { outer, inner } = relationRings(el);
    addArea(water, outer, inner);
  } else if (el.type === "way" && (tags.leisure || tags.landuse)) {
    addArea(parks, [geom(el)], [], tags.name || "");
  } else if (el.type === "relation" && tags.leisure === "park") {
    const { outer } = relationRings(el);
    addArea(parks, outer, [], tags.name || "");
  }
}

// Car routes: for each big named road, the longest joined-up stretch.
const ROUTE_NAMES = ["Tranquille Road", "Fortune Drive", "MacKenzie Avenue", "Royal Avenue", "Schubert Drive", "Overlanders Bridge"];
const routes = {};
for (const name of ROUTE_NAMES) {
  const chains = stitch(roadPiecesByName[name] || []);
  chains.sort((a, b) => lineLength(b) - lineLength(a));
  if (chains[0]) routes[name] = chains[0];
}

const output = {
  credit: "© OpenStreetMap contributors",
  origin: ORIGIN,
  metersPerUnit: METERS_PER_UNIT,
  bounds: { minX, maxX, minZ, maxZ },
  roads,
  buildings,
  water,
  parks,
  trees,
  routes,
};

writeFileSync(new URL("../lib/north-shore-osm.json", import.meta.url), JSON.stringify(output));
console.log(
  `roads ${roads.length}, buildings ${buildings.length}, water ${water.length}, parks ${parks.length}, trees ${trees.length}, routes ${Object.keys(routes).join(", ")}`,
);
console.log("bounds", output.bounds);
